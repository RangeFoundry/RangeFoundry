import { type Cartridge, findById, loadCartridges } from '@rangefoundry/range-catalog'
import { recordFigures } from '@rangefoundry/svg-drawings/cartridge'
import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { drawable } from '../src/cartridge-sheet.ts'
import { CartridgeRecord } from '../src/index.ts'
import { metric, render, us } from './render.tsx'

const cartridges = await loadCartridges()

function cartridge(id: string): Cartridge {
  const found = findById(cartridges, id)
  if (!found) throw new Error(`no cartridge ${id}`)
  return found
}

const drawing = (id: string) => screen.queryByRole('img', { name: `Side view of ${cartridge(id).name}` })

describe('drawable', () => {
  it('draws the case of every cartridge with a whole sheet, and only from its own values', () => {
    const drawn = cartridges.filter((c) =>
      recordFigures(drawable(c)).some((f) => f.drawn.some((d) => d.side === 'cartridge')),
    )
    // of the others 24 have no dimensions, 8 a closed front, 2 too few values and 2 are pellets
    expect(drawn).toHaveLength(cartridges.length - 36)
  })
})

it('says where dimensions come from that are not of C.I.P., and marks those that are estimates', () => {
  const { rerender } = render(<CartridgeRecord cartridge={cartridge('30-badger')} display={metric} isWhole />)
  expect(
    screen.getByText(/^A wildcat.*drawing of the chamber.*with ≈ are estimates.*overall length is missing/),
  ).toBeTruthy()
  expect(screen.getByRole('row', { name: 'L3 Case length ≈ 29.42 mm' })).toBeTruthy()
  expect(screen.getByRole('row', { name: 'α Shoulder angle 32.8°' })).toBeTruthy()
  rerender(<CartridgeRecord cartridge={cartridge('308-win')} display={metric} />)
  expect(screen.queryByText(/estimates|SAAMI|wildcat/)).toBeNull()
})

describe('CartridgeRecord', () => {
  it('gives the diameter of a pellet, which has no case to draw', () => {
    render(<CartridgeRecord cartridge={cartridge('4-5-mm-diabolo')} display={metric} />)
    expect(screen.getByText(/pellet has no case.* 4\.50 mm\./)).toBeTruthy()
    expect(drawing('4-5-mm-diabolo')).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('writes the symbols and values on the drawing and in the table, in the display unit', () => {
    const { rerender } = render(<CartridgeRecord cartridge={cartridge('308-win')} display={metric} isWhole />)
    expect(drawing('308-win')?.textContent).toContain('L3 51.18')
    expect(screen.getByRole('row', { name: 'L3 Case length 51.18 mm' })).toBeTruthy()
    expect(screen.getByRole('row', { name: 'α Shoulder angle 40°' })).toBeTruthy()
    expect(drawing('308-win')?.textContent).toContain('α 40°')
    rerender(<CartridgeRecord cartridge={cartridge('308-win')} display={us} />)
    expect(drawing('308-win')?.textContent).toContain('L3 2.0150')
  })

  it('draws the rim as wide as the C.I.P. sheet gives it', () => {
    render(<CartridgeRecord cartridge={cartridge('30-30-win')} display={metric} />)
    expect(drawing('30-30-win')?.textContent).toContain('∅R1 12.85')
    const outline = drawing('30-30-win')?.querySelector('defs path')?.getAttribute('d') ?? ''
    const radii = [...outline.matchAll(/[ML]\S+ (\S+?)(?=[LZ]|$)/g)].map((m) => Number(m[1]))
    expect(2 * Math.max(...radii)).toBeCloseTo(12.85, 1)
  })

  it('rounds an angle the same way in the drawing and in the table', () => {
    render(<CartridgeRecord cartridge={cartridge('460-weath-mag')} display={metric} isWhole />)
    expect(drawing('460-weath-mag')?.textContent).toContain('α 56.3°')
    expect(screen.getByRole('row', { name: 'α Shoulder angle 56.3°' })).toBeTruthy()
  })

  it('names a tapped dimension under the drawing and marks its lines', async () => {
    const { container } = render(<CartridgeRecord cartridge={cartridge('300-win-mag')} display={metric} />)
    await userEvent.click(screen.getByText('∅R3 13.51'))
    expect(screen.getByText('R3: Belt diameter, 13.51 mm')).toBeTruthy()
    expect(container.querySelector('[data-marked="R3"]')).not.toBeNull()
  })

  it('draws a shotshell in the usual length, and in the one that is picked', async () => {
    render(<CartridgeRecord cartridge={cartridge('12')} display={metric} />)
    expect(drawing('12')?.textContent).toContain('l 69.8')
    expect(screen.getByRole('row', { name: 'l Case length 69.80 mm' })).toBeTruthy()
    await userEvent.selectOptions(screen.getByLabelText('Case length'), '12/76')
    expect(drawing('12')?.textContent).toContain('l 76')
    expect(screen.getByRole('row', { name: 'l Case length 76.00 mm' })).toBeTruthy()
  })

  it('gives a cartridge without a rim diameter a simple outline with its neck and says so', () => {
    render(<CartridgeRecord cartridge={cartridge('7-x-67-r-luyven')} display={metric} />)
    // P1 at the head, P2 at L1, H1 at L2 and H2 at the mouth, 23.3 mm under the tip
    const [side] = drawing('7-x-67-r-luyven')?.querySelector('path')?.getAttribute('d')?.split('L-') ?? []
    expect(side?.match(/[\d.]+/g)?.map((n) => Number(Number(n).toFixed(3)))).toEqual([
      6.135, 90, 5.735, 36.47, 4.12, 29.95, 4.12, 23.3,
    ])
    expect(screen.getByText(/^A simple outline/)).toBeTruthy()
  })

  it('draws the curved shoulder the sheet of 5 mm / 35 SMc lists', () => {
    render(<CartridgeRecord cartridge={cartridge('5-mm-35-smc')} display={metric} />)
    expect(drawing('5-mm-35-smc')?.querySelector('defs path')?.getAttribute('d')).toContain('L29.54 4.615L30.05 4.3L')
  })

  it('says why there is no drawing', () => {
    const { rerender } = render(<CartridgeRecord cartridge={cartridge('22-long-shot')} display={metric} />)
    expect(screen.getByText(/the front of this cartridge is closed/)).toBeTruthy()
    rerender(<CartridgeRecord cartridge={cartridge('44-automag')} display={metric} />)
    expect(screen.getByText('No drawing: the catalogue has no dimensions for this cartridge.')).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('has a text for every note on a drawn cartridge', () => {
    const open = cartridges.filter((c) => !c.sheet?.closedFront)
    const codes = open.flatMap((c) =>
      recordFigures(drawable(c)).flatMap((f) =>
        f.drawn.flatMap((d) => (d.side === 'cartridge' ? d.p.notes.map((n) => n.code) : [])),
      ),
    )
    expect([...new Set(codes)].toSorted()).toEqual(['chamferAngle', 'grooveAngle', 'grooveDerivedE'])
  })
})
