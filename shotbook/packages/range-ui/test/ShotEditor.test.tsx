import { loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Point, Shot } from '@rangefoundry/session-model'
import { bullOf, groupScore } from '@rangefoundry/session-stats'
import { fireEvent, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { aimId, ShotEditor, useTargetZoom } from '../src/index.ts'
import type { ShotEditorProps } from '../src/ShotEditor.tsx'
import { metric, mm, render } from './render.tsx'

const spies = {
  onSelect: vi.fn<ShotEditorProps['onSelect']>(),
  onPlace: vi.fn<ShotEditorProps['onPlace']>(),
  onMove: vi.fn<ShotEditorProps['onMove']>(),
  onDelete: vi.fn<(ids: readonly string[]) => void>(),
}
beforeEach(() => vi.clearAllMocks())

const photo = { src: 'photo.jpg', left: -0.06, top: 0.08, width: 0.16, height: 0.12 }
const shots: Shot[] = [
  { x: mm(5), y: mm(-3) },
  { x: mm(-20), y: mm(4) },
]

function Editor(
  props: { [K in 'shots' | 'face' | 'photo' | 'aim' | 'selected']?: ShotEditorProps[K] | undefined },
): ReactElement {
  const held = props.shots ?? shots
  const zoom = useTargetZoom([], props.face)
  return (
    <ShotEditor
      label="Target"
      display={metric}
      scores={undefined}
      countsTenths={false}
      hole={mm(5)}
      isLetThrough={false}
      placeLabel="Add"
      {...spies}
      face={props.face}
      photo={props.photo}
      aim={props.aim}
      selected={props.selected}
      shots={held}
      zoom={zoom}
    />
  )
}

/** Taps, or drags to `to`, where a point of the target is drawn, mm, y down. */
function press(from: { x: number; y: number }, to = from): void {
  const svg = screen.getByRole('group', { name: 'Target' })
  const [left = 0, top = 0, w = 1, h = 1] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number)
  svg.getBoundingClientRect = () => new DOMRect(0, 0, 1000, (1000 * h) / w)
  svg.setPointerCapture = () => undefined
  // the marks and the picture are drawn from the corner of the part
  const [, dx = 0, dy = 0] =
    /translate\((\S+) (\S+)\)/
      .exec(svg.querySelector('g > g[transform]')?.getAttribute('transform') ?? '')
      ?.map(Number) ?? []
  const at = (p: { x: number; y: number }) => ({
    clientX: ((p.x + dx - left) / w) * 1000,
    clientY: ((p.y + dy - top) / w) * 1000,
    pointerId: 1,
    isPrimary: true,
    button: 0,
    pointerType: 'mouse',
  })
  fireEvent.pointerDown(svg, at(from))
  if (to !== from) fireEvent.pointerMove(svg, at(to))
  fireEvent.pointerUp(svg, at(to))
}

const near = ({ x, y }: { x: number; y: number }) => ({ x: expect.closeTo(x, 6), y: expect.closeTo(y, 6) })

describe('the holes of a saved target', () => {
  it.each([
    ['a grid', undefined],
    ['a photo', photo],
  ])('are set, picked and moved in mm from its middle on %s', (_, behind) => {
    const { rerender } = render(<Editor photo={behind} />)
    press({ x: 30, y: 20 })
    expect(spies.onPlace).toHaveBeenLastCalledWith(near({ x: 30, y: 20 }))
    press({ x: 5, y: 3 })
    expect(spies.onSelect.mock.lastCall?.[0]).toBe('0')
    rerender(<Editor photo={behind} selected="0" />)
    press({ x: 5, y: 3 }, { x: 15, y: -7 })
    expect(spies.onMove.mock.lastCall?.slice(0, 2)).toEqual(['0', near({ x: 15, y: -7 })])
    expect(spies.onPlace).toHaveBeenCalledOnce()
  })

  it('and the point of aim move by a tenth of a mm by key, and Delete takes one away', async () => {
    render(<Editor aim={{ x: mm(1), y: mm(1) }} />)
    screen.getByRole('button', { name: /^Shot 1/ }).focus()
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}')
    expect(spies.onMove).toHaveBeenLastCalledWith('0', near({ x: 5, y: 2.9 }), true)
    await userEvent.keyboard('{Delete}')
    expect(spies.onDelete).toHaveBeenLastCalledWith(['0'])
    screen.getByRole('button', { name: /^Point of aim: 1.00 mm right/ }).focus()
    await userEvent.keyboard('{Alt>}{ArrowRight}{/Alt}')
    expect(spies.onMove).toHaveBeenLastCalledWith(aimId, near({ x: 1.1, y: -1 }), true)
  })

  it('stay in reach where one lies far off the print', () => {
    const { rerender } = render(<Editor />)
    const far = { x: mm(300), y: mm(0) }
    rerender(<Editor shots={[...shots, far]} />)
    press({ x: 300, y: 0 })
    expect(spies.onSelect.mock.lastCall?.[0]).toBe('2')
  })

  it('can be set on all of a photo larger than the print, also when it takes the place of the drawing', () => {
    const large = { ...photo, left: -0.3, top: 0.3, width: 0.6, height: 0.6 }
    const { rerender } = render(<Editor />)
    rerender(<Editor photo={large} />)
    press({ x: 280, y: -280 })
    expect(spies.onPlace).toHaveBeenLastCalledWith(near({ x: 280, y: -280 }))
  })

  it('are drawn over the photo once it is there', () => {
    const { container } = render(<Editor photo={photo} />)
    const image = container.querySelector('image')
    expect(image?.getAttribute('visibility')).toBe('hidden')
    if (image) fireEvent.load(image)
    expect(image?.hasAttribute('visibility')).toBe(false)
  })
})

const sheets = (await loadTargetFaces()).filter((f) => (f.bulls?.length ?? 0) > 1)

it.each(sheets)('a tap in the middle of each bull of $id scores the highest ring it has', (sheet) => {
  render(<Editor face={sheet} shots={[]} />)
  const bulls = sheet.bulls ?? []
  for (const { x, y } of bulls) press({ x: x.value, y: -y.value })
  const taps = spies.onPlace.mock.calls.map(([p]): Point => ({ x: mm(p.x), y: mm(-p.y) }))
  expect(taps.map((p) => bullOf(sheet, p)?.number)).toEqual(
    bulls.map((b) => bullOf(sheet, { x: mm(b.x.value), y: mm(b.y.value) })?.number),
  )
  const highest = sheet.rings.at(-1)?.value
  const score = groupScore({ id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: taps }, sheet, { bullet: mm(5) })
  expect('issue' in score ? score.issue.code : score.score.shots.map((s) => s.value)).toEqual(
    highest === undefined ? 'no-rings' : bulls.map(() => highest),
  )
})
