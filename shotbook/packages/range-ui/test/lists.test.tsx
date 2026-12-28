import type { Session } from '@rangefoundry/session-model'
import type { DisciplineResult, SessionResults, Summary } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { cleanup, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CatalogPicker,
  type CatalogPickerProps,
  CompareGrid,
  SessionList,
  ShotTable,
  VelocityTable,
} from '../src/index.ts'
import { metric, mm, ms, render, us } from './render.tsx'

const session = (id: string, date: string, over: Partial<Session> = {}): Session => ({
  id,
  date,
  distance: mm(100_000),
  groups: [{ id: 'g', name: 'G', distance: mm(100_000), aim: { x: mm(0), y: mm(0) }, shots: [{ x: mm(0), y: mm(0) }] }],
  ...over,
})

const shotAt = (id: string, metres: number): Session['groups'][number] => ({
  id,
  name: id,
  cartridgeId: 'c1',
  distance: mm(metres * 1000),
  aim: { x: mm(0), y: mm(0) },
  shots: [],
})
const at = (x: number) => ({ x: mm(x), y: mm(0) })
/** Of one of two groups, with an open cartridge; of none without `one`. */
const resultsOf = (one?: Partial<DisciplineResult>): SessionResults => {
  const score = { rings: 17, tenths: 18.5, countsTenths: false }
  return {
    results: one ? [{ score, shots: 2, groups: [], stages: [], cartridgeOpen: true, waiting: 0, ...one }] : [],
    scored: one ? 1 : 0,
    groups: 2,
    waiting: 0,
  }
}

it('names what the groups were shot with, not what is only offered for the next target', () => {
  const groups = [{ ...shotAt('g', 100), shots: [at(0), at(20)] }]
  const offer = { cartridgeId: 'c2', distance: mm(300_000), disciplineId: 'd2' }
  const sessions = [{ ...session('a', '2026-05-01', { groups }), ...offer }]
  const names = { disciplineName: (id: string) => id, cartridgeName: (id: string) => id }
  render(<SessionList sessions={sessions} display={metric} href={({ id }) => id} {...names} />)
  expect(screen.getByRole('link').textContent).toMatch(/c1\s· 100\sm/)
  expect(screen.getByRole('link').textContent).not.toMatch(/c2|300|d2/)
})

describe('SessionList', () => {
  it('lists sessions newest first as links, with what their groups were shot with', () => {
    const mixed = [shotAt('x', 25), shotAt('y', 25), shotAt('z', 50)]
    render(
      <SessionList
        sessions={[session('a', '2026-05-01'), session('b', '2026-06-02', { place: 'Range 3', groups: mixed })]}
        display={metric}
        href={({ id }) => `#/sessions/${id}`}
        cartridgeName={(id) => (id === 'c1' ? '308 Win' : undefined)}
      />,
    )
    const links = screen.getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['#/sessions/b', '#/sessions/a'])
    expect(within(links[0] as HTMLElement).getByText('Range 3 · 308 Win · 25 m, 50 m')).toBeTruthy()
    expect(within(links[1] as HTMLElement).getByText('1 group · 1 shot')).toBeTruthy()
  })

  it('lists of one day the session made last first', () => {
    const sessions = [session('first', '2026-05-01'), session('last', '2026-05-01'), session('older', '2026-04-01')]
    render(<SessionList sessions={sessions} display={metric} href={({ id }) => id} />)
    expect(screen.getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['last', 'first', 'older'])
  })

  it('counts velocities apart from shots', () => {
    const groups = [
      {
        id: 'g',
        name: 'G',
        aim: { x: mm(0), y: mm(0) },
        shots: [{ x: mm(0), y: mm(0) }],
        velocities: [{ velocity: ms(800) }, { velocity: ms(805) }],
      },
    ]
    render(<SessionList sessions={[session('a', '2026-05-01', { groups })]} display={metric} href={({ id }) => id} />)
    expect(screen.getByText('1 group · 1 shot · 2 velocities')).toBeTruthy()
  })

  it('gives the smallest group of a sheet of several bulls from each bull', () => {
    const bulls = [0, 100].map((x) => ({ x: { value: x }, y: { value: 0 } }))
    const groups = [{ id: 'g', name: 'G', faceId: 'sheet', aim: at(0), shots: [at(0), at(102)] }]
    const props = { sessions: [session('a', '2026-05-01', { groups })], display: metric, href: ({ id }: Session) => id }
    render(<SessionList {...props} faces={[{ id: 'sheet', bulls }]} />)
    expect(screen.getByText('2.00 mm')).toBeTruthy()
  })

  it('shows the name over the date, the discipline, the score and the smallest group', () => {
    const groups = [30, 20].map((x) => ({ ...shotAt(`g${x}`, 100), shots: [at(0), at(x)] }))
    const scored = groups.map((g) => ({ ...g, disciplineId: 'd1' }))
    const named = { ...session('b', '2026-06-02', { groups: scored }), name: 'Load A' }
    render(
      <SessionList
        sessions={[session('a', '2026-05-01', { groups }), named]}
        display={metric}
        href={({ id }) => id}
        disciplineName={() => '50m Rifle'}
        results={(s) => (s.id === 'b' ? resultsOf({ disciplineId: 'd1', programme: 60, max: 600 }) : resultsOf())}
        actions={(s) => <button type="button">menu {s.id}</button>}
      />,
    )
    const [first, second] = screen.getAllByRole('link') as [HTMLElement, HTMLElement]
    expect(first.textContent).toMatch(
      /Load A2 June 202617\sof 600\s· 50m Rifle\s· 18\.5\sin tenths\s· 2\sof 60\sshotsc1\s· 100\smScore in 1\sof 2\sgroups\s· 2\sgroups\s· 4\sshots\s· Best group 20\.00\smm \(2\sshots\)The cartridge is not confirmed\.$/,
    )
    expect(second.textContent).not.toContain('not confirmed')
    expect(second.textContent).toMatch(/1 May 202620\.00 mmBest group \(2 shots\)c1\s· 100\sm2\sgroups\s· 4\sshots$/)
    // no button inside a link
    expect(within(first).queryByRole('button')).toBeNull()
    expect(screen.getByRole('button', { name: 'menu b' })).toBeTruthy()
  })

  it('shows no smallest group while the score is not known yet', () => {
    const groups = [{ ...shotAt('g', 100), shots: [at(0), at(20)] }]
    render(
      <SessionList
        sessions={[session('a', '2026-05-01', { groups })]}
        display={metric}
        href={({ id }) => id}
        results={() => null}
      />,
    )
    expect(screen.getByRole('link').textContent).toMatch(/100\sm1\sgroup\s· 2\sshots$/)
  })
})

it('shows the first line of the note of a session, without blanks around it', () => {
  const noted = [session('a', '2026-05-01', { notes: '\n New scope; calm \nWarm barrel' }), session('b', '2026-04-01')]
  render(<SessionList sessions={noted} display={metric} href={({ id }) => id} />)
  const [first, second] = screen.getAllByRole('link')
  expect(first?.lastChild?.textContent).toBe('New scope; calm ')
  expect(second?.lastChild?.textContent).toMatch(/shot/)
})

describe('SessionList of groups that differ', () => {
  it('says of a score nothing more where every group has one, and nothing of a cartridge without a score', () => {
    const groups = [{ ...shotAt('g', 100), shots: [at(0), at(20)] }]
    const props = { sessions: [session('a', '2026-05-01', { groups })], display: metric }
    const all = { ...resultsOf({ max: 20 }), groups: 1 }
    const { rerender } = render(<SessionList {...props} href={({ id }) => id} results={() => all} />)
    expect(screen.getByRole('link').textContent).toMatch(
      /17\sof 20\s· Score\s· 18\.5\sin tenths.*1\sgroup\s· 2\sshots.*The cartridge is not confirmed/,
    )
    rerender(<SessionList {...props} href={({ id }) => id} results={() => resultsOf()} />)
    expect(screen.getByRole('link').textContent).not.toMatch(/Score|not confirmed/)
  })

  it('tells two matches of one discipline apart by their target', () => {
    const results = ['m', 'y'].map((faceId) => ({
      disciplineId: 'd',
      score: { rings: 90, countsTenths: false },
      shots: 10,
      groups: [],
      cartridgeOpen: false,
      waiting: 0,
      stages: [{ names: [], faceId, shots: 10, groups: [], waiting: 0 }],
    }))
    const names = { disciplineName: () => 'Match', faceName: (id: string) => `Face ${id}` }
    const all = { results, scored: 2, groups: 2, waiting: 0 }
    const card = { sessions: [session('a', '2026-05-01')], display: metric, results: () => all }
    render(<SessionList {...card} {...names} href={({ id }) => id} />)
    expect(screen.getByRole('link').textContent).toMatch(/90\s· Match\s· Face m90\s· Match\s· Face y/)
  })

  it('takes the best of groups at several distances by the angle, and leaves out one without a distance', () => {
    const { distance: _, ...nowhere } = { ...shotAt('n', 1), shots: [at(0), at(1)] }
    const groups = [
      { ...shotAt('near', 25), shots: [at(0), at(20)] },
      { ...shotAt('far', 100), shots: [at(0), at(30)] },
    ]
    const props = { display: metric, href: ({ id }: Session) => id }
    const { rerender } = render(
      <SessionList {...props} sessions={[session('a', '2026-05-01', { groups: [...groups, nowhere] })]} />,
    )
    expect(screen.getByText('0.30 mrad')).toBeTruthy()
    rerender(
      <SessionList {...props} sessions={[session('a', '2026-05-01', { groups: [...groups.slice(1), nowhere] })]} />,
    )
    expect(screen.getByText('30.00 mm')).toBeTruthy()
  })
})

describe('SessionList of odd groups', () => {
  it('keeps every session in reach when a group of one cannot be worked out', () => {
    const far = { ...shotAt('far', 100), shots: [at(0), at(1e200)] }
    const near = { ...shotAt('near', 100), shots: [at(0), at(20)] }
    const sessions = [
      session('a', '2026-05-01', { groups: [far, near] }),
      session('b', '2026-05-02', { groups: [near] }),
    ]
    render(<SessionList sessions={sessions} display={metric} href={({ id }) => id} />)
    const [ofB, ofA] = screen.getAllByRole('link') as [HTMLElement, HTMLElement]
    expect(within(ofA).getByText('20.00 mm')).toBeTruthy()
    expect(ofA.textContent).toContain('A value is far too large')
    expect(ofB.textContent).not.toContain('A value is far too large')
  })

  it('shows a distance that is no whole number of metres with one decimal', () => {
    const groups = [shotAt('x', 22.86), shotAt('y', 100)]
    render(<SessionList sessions={[session('a', '2026-05-01', { groups })]} display={metric} href={({ id }) => id} />)
    expect(screen.getByText('c1 · 22.9 m, 100 m')).toBeTruthy()
  })
})

describe('SessionList without sessions', () => {
  it('says when there are none', () => {
    render(<SessionList sessions={[]} display={metric} href={({ id }) => id} />)
    expect(screen.getByText('No sessions yet.')).toBeTruthy()
  })
})

/** The links that show. */
const shown = () => screen.queryAllByRole('link').map((l) => l.getAttribute('href'))

it('SessionList hides the cards and months a search did not find, and draws no card again for it', () => {
  const sessions = [session('a', '2026-05-01'), session('b', '2026-06-02'), session('c', '2026-06-03')]
  const results = vi.fn<() => SessionResults>(() => resultsOf())
  const props = { sessions, months: true, display: metric, href: ({ id }: Session) => id, results }
  const { rerender } = render(<SessionList {...props} />)
  expect(shown()).toEqual(['c', 'b', 'a'])
  results.mockClear()
  rerender(<SessionList {...props} found={sessions.slice(1, 2)} />)
  expect(shown()).toEqual(['b'])
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['June 2026'])
  rerender(<SessionList {...props} found={[]} />)
  expect(shown()).toEqual([])
  rerender(<SessionList {...props} />)
  expect(shown()).toEqual(['c', 'b', 'a'])
  expect(results).not.toHaveBeenCalled()
})

it('SessionList puts the sessions of a month under its heading', () => {
  const sessions = ['2026-05-01', '2026-06-02', '2026-05-30', '2025-05-02'].map((date) => session(date, date))
  render(<SessionList months sessions={sessions} display={metric} href={({ id }) => id} />)
  const lists = screen.getAllByRole('list').map((l) => within(l).getAllByRole('link').length)
  expect(screen.getAllByRole('heading').map((h, i) => [h.textContent, lists[i]])).toEqual([
    ['June 2026', 1],
    ['May 2026', 2],
    ['May 2025', 1],
  ])
})

it('SessionList shortens a long name, and shows the date for one that cannot be seen', () => {
  const sessions = [
    session('a', '2026-05-01', { name: 'n'.repeat(300) }),
    session('b', '2026-04-01', { name: '\u200B' }),
  ]
  render(<SessionList sessions={sessions} display={metric} href={({ id }) => id} />)
  const [first, second] = screen.getAllByRole('link')
  expect(within(first as HTMLElement).getByText(`${'n'.repeat(100)}…`)).toBeTruthy()
  expect(within(first as HTMLElement).getByText('1 May 2026')).toBeTruthy()
  expect(within(second as HTMLElement).getAllByText('1 April 2026')).toHaveLength(1)
})

/** A CEP with the scatter of `n` shots in a round group. */
const cepFrom = (value: number, n = 25) => ({
  cep: {
    value: si<'angle'>(value),
    tested: {
      mean: value,
      squares: 0.27 * value ** 2 * n,
      degreesOfFreedom: n - 1,
      share: 1 / (n - 1),
      relative: 0.27,
    },
  },
})
/** A velocity mean from 10 velocities with this standard error. */
const speed = (value: number, error: number) => ({
  velocityMean: { value: ms(value), tested: { variance: error ** 2, degreesOfFreedom: 9 } },
  velocityCount: 10,
})

const summary = (cep: number): Summary => ({
  shotCount: { value: si(5) },
  ...cepFrom(cep),
  velocityMean: { value: ms(800) },
})

describe('CompareGrid', () => {
  const subjects = [
    { label: 'A', summary: summary(1e-4) },
    { label: 'B', summary: summary(3e-4) },
    { label: 'C', summary: summary(1.1e-4) },
  ]

  it('shows values and deltas against A, shading meaningful ones', () => {
    render(<CompareGrid subjects={subjects} display={metric} />)
    expect(screen.getByRole('columnheader', { name: 'A (baseline)' })).toBeTruthy()
    const cep = screen.getByRole('row', { name: /^CEP \(mrad\)/ })
    const cells = within(cep).getAllByRole('cell')
    expect(cells.map((c) => c.textContent)).toEqual(['0.10', '0.30+0.20 (meaningful)', '0.11+0.01'])
    expect((cells[1] as HTMLElement).style.background).not.toBe('')
    expect((cells[2] as HTMLElement).style.background).toBe('')
    expect(screen.getByText(/^CEP: about half of the shots/)).toBeTruthy()
  })

  it('gives a size without a distance its own unit in a row of angles, and none in a row of sizes', () => {
    const nowhere = { ...summary(1e-4), cep: undefined, noDistance: true, lengths: { cep: mm(69.43) } }
    const { rerender } = render(
      <CompareGrid subjects={[...subjects, { label: 'D', summary: nowhere }]} display={metric} />,
    )
    const angles = screen.getByRole('row', { name: /^CEP \(mrad\)/ })
    expect(within(angles).getAllByRole('cell').at(-1)?.textContent).toBe('69.43 mm')
    const both = ['A', 'B'].map((label) => ({ label, summary: nowhere }))
    rerender(<CompareGrid subjects={both} display={metric} />)
    const sizes = screen.getByRole('row', { name: /^CEP \(mm\)/ })
    expect(within(sizes).getAllByRole('cell')[0]?.textContent).toBe('69.43')
  })

  it('keeps only the rows with a meaningful difference', async () => {
    render(<CompareGrid subjects={subjects} display={metric} />)
    expect(screen.getAllByRole('row')).toHaveLength(4)
    await userEvent.click(screen.getByRole('switch', { name: 'Only differences' }))
    expect(screen.getAllByRole('row').map((r) => r.firstChild?.textContent)).toEqual(['Value', 'CEP (mrad)'])
  })

  it('says when nothing differs', async () => {
    render(<CompareGrid subjects={[subjects[0], subjects[2]].filter((s) => s !== undefined)} display={metric} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Only differences' }))
    expect(screen.getByText('No difference shown in: CEP. A smaller one can still be there.')).toBeTruthy()
  })
})

const values = (n: number, over: Partial<Summary> = {}): Summary => ({
  ...summary(1e-4),
  shotCount: { value: si(n) },
  extremeSpread: { value: si(2e-4 + n * 1e-6) },
  groupSizes: [n],
  ...over,
})
const show = (...summaries: Summary[]) =>
  render(<CompareGrid subjects={summaries.map((s, i) => ({ label: 'ABC'[i] ?? '', summary: s }))} display={metric} />)
const mean = (n: number, error: number) => values(n, { ...speed(800, error), velocityCount: n })

/** A tested CEP, from 25 shots or from too few. */
const tested = (value: number, few = false) => cepFrom(value, few ? 3 : 25)
const bare = { velocityMean: undefined }

/** 25 shots, all with one velocity. */
const still = (v: number) =>
  values(25, {
    velocityMean: { value: ms(v), tested: { variance: 0, degreesOfFreedom: 24 } },
    velocityEs: { value: ms(0) },
    velocityCount: 25,
  })

/** The first line of the grid, and the lines after it, above the table. */
const lines = () =>
  [...document.querySelectorAll('.mantine-Paper-root .mantine-Stack-root > *')].map((e) =>
    e.textContent?.replaceAll('\u00a0', ' '),
  )

describe('CompareGrid verdict', () => {
  it('says first that the shots are too few', () => {
    show(values(3, { ...bare, ...tested(1e-4, true) }), values(3, { ...bare, ...tested(1.1e-4, true) }))
    expect(lines()).toEqual(['Too few shots to tell B apart from A.'])
  })

  it('says so too where nothing could be tested, and for the subjects it holds for', () => {
    show(values(10, bare), values(1, { ...bare, cep: undefined }), values(3, { ...bare, ...tested(1e-4, true) }))
    expect(lines()).toEqual(['Too few shots to tell B and C apart from A.'])
  })

  it('blames no number of shots where a group cannot be worked out', () => {
    const subjects = [
      { label: 'A', summary: values(25, { ...bare, cep: undefined }), failed: true },
      { label: 'B', summary: values(25, bare) },
    ]
    render(<CompareGrid subjects={subjects} display={metric} />)
    expect(lines()).toEqual([])
  })

  it('says that a distance is missing and where to set it, not that the shots are too few', () => {
    const nowhere = values(25, { ...bare, cep: undefined, extremeSpread: undefined, noDistance: true })
    const missing = 'a group has no distance, so its size is not compared. Open that group and set Distance at the top.'
    show(values(25, bare), nowhere)
    expect(lines()).toEqual([`B: ${missing}`])
    cleanup()
    show(nowhere, nowhere, values(1, { ...bare, cep: undefined }))
    expect(lines()).toEqual([`A and B: ${missing}`, 'Too few shots to tell C apart from A.'])
  })

  it('says that a suggested distance has to be confirmed, and shows the size it knows', () => {
    const lengths = { extremeSpread: mm(35), cep: mm(12) }
    const nowhere = values(25, { ...bare, cep: undefined, extremeSpread: undefined, noDistance: true, lengths })
    const subjects = [
      { label: 'A', summary: values(25, bare) },
      { label: 'B', summary: nowhere, distanceOpen: true },
      { label: 'C', summary: nowhere, distanceOpen: false },
    ]
    render(<CompareGrid subjects={subjects} display={metric} />)
    expect(lines()).toEqual([
      expect.stringMatching(/^B: the distance of a group is only suggested.* confirm the distance at the top\.$/),
      expect.stringMatching(/^C: a group has no distance/),
    ])
    const spread = screen.getByRole('row', { name: /^Extreme spread \(mrad\)/ })
    expect(
      within(spread)
        .getAllByRole('cell')
        .map((c) => c.textContent?.slice(-8)),
    ).toEqual(['0.22', '35.00 mm', '35.00 mm'])
  })

  it('says why a session has no velocity mean', () => {
    show(values(25, bare), values(25, { ...bare, mixedCartridges: true }))
    expect(screen.getByText(/^B: The SD is within groups.* have different cartridges/)).toBeTruthy()
  })

  it('names what the shots cannot tell before what differs', () => {
    const [slow, fast] = [speed(800, 1), speed(850, 1)]
    show(values(3, { ...tested(1e-4, true), ...slow }), values(3, { ...tested(1e-4, true), ...fast }))
    expect(lines()).toEqual([
      'Too few shots to tell B apart from A in: CEP.',
      'B is faster than A.',
      'Velocity mean 850 m/s instead of 800 m/s.',
    ])
  })
})

/** The SD of `n` velocities. */
const sd = (value: number, n = 50) => ({
  velocitySd: {
    value: ms(value),
    tested: {
      mean: value,
      squares: (Math.PI / 2 - 1) * value ** 2 * n,
      degreesOfFreedom: n - 1,
      share: 1 / (n - 1),
      relative: Math.PI / 2 - 1,
    },
  },
})

describe('CompareGrid verdict by value', () => {
  it('says which way each value differs', () => {
    const [wide, tight] = [
      values(50, { ...tested(9e-4), ...speed(850, 1), ...sd(12) }),
      values(50, { ...tested(1e-4), ...speed(800, 1), ...sd(3) }),
    ]
    show(wide, tight)
    expect(lines()).toEqual([
      'B is tighter, slower and more even than A.',
      'CEP 0.10 mrad instead of 0.90 mrad: about half of the shots lie in this circle.',
      'Velocity mean 800 m/s instead of 850 m/s.',
      'Velocity SD 3.0 m/s instead of 12.0 m/s.',
    ])
    cleanup()
    show(tight, wide)
    expect(lines()).toEqual([
      'B is wider, faster and less even than A.',
      'CEP 0.90 mrad instead of 0.10 mrad: about half of the shots lie in this circle.',
      'Velocity mean 850 m/s instead of 800 m/s.',
      'Velocity SD 12.0 m/s instead of 3.0 m/s.',
    ])
  })

  it('says what was tested where only another value has too few shots', () => {
    const velocities = values(0, {
      cep: undefined,
      extremeSpread: undefined,
      ...speed(800, 1),
      ...sd(3, 3),
    })
    show(velocities, velocities)
    expect(lines()).toEqual([
      'Too few shots to tell B apart from A in: Velocity SD.',
      'No difference shown in Velocity mean between B and A. A smaller one can still be there.',
    ])
  })

  it('claims no equality where none is shown', () => {
    show(values(10, bare), values(10, bare), values(10, { ...bare, ...tested(9e-4) }))
    expect(lines()).toEqual([
      'C is wider than A.',
      'No difference shown in CEP between B and A. A smaller one can still be there.',
    ])
  })

  it('names for each subject the values that were tested', () => {
    show(values(10, speed(800, 1)), values(10, speed(800, 1)), values(10, bare))
    expect(lines()).toEqual([
      'No difference shown in CEP and Velocity mean between B and A. A smaller one can still be there.',
      'No difference shown in CEP between C and A. A smaller one can still be there.',
    ])
  })

  it('says that nothing is in common where one has shots only and the other velocities only', () => {
    const none = { cep: undefined, extremeSpread: undefined, meanRadius: undefined }
    const speeds = { ...mean(25, 1), ...none, shotCount: { value: si<'count'>(0) } }
    show(values(25, bare), speeds, values(0, { ...bare, ...none }))
    // the empty one lacks shots
    expect(lines()).toEqual([
      'Too few shots to tell C apart from A.',
      'No value can be tested between B and A: one side has only shots, the other only velocities.',
    ])
  })

  it('puts subjects with the same outcome in one line', () => {
    const fast = {
      ...mean(3, 1),
      ...tested(1e-4, true),
      ...speed(850, 1),
    }
    show({ ...mean(3, 1), ...tested(1e-4, true) }, fast, fast)
    expect(lines()).toEqual(['Too few shots to tell B and C apart from A in: CEP.', 'B and C are faster than A.'])
  })

  it('says of equal readings that they cannot be tested, not that they are too few', () => {
    show(still(800), still(820))
    expect(lines()).toEqual([
      'Not tested between B and A: Velocity mean. All readings of at least one side are equal.',
      'No difference shown in CEP between B and A. A smaller one can still be there.',
    ])
  })
})

const groupNamed = (name: string) => ({ id: name, name, aim: { x: si<'length'>(0), y: si<'length'>(0) }, shots: [] })

describe('CompareGrid stray shots', () => {
  it('names below the difference the stray shot it rests on, and in one line all that rest on it', () => {
    const summaries = [
      values(25, bare),
      values(25, { ...bare, ...tested(9e-4) }),
      values(25, { ...bare, ...tested(9e-4) }),
    ]
    const subjects = summaries.map((s, i) => ({ label: 'ABC'[i] ?? '', summary: s }))
    const hint = 'lies far from the others, and without it this difference would not show. Look at it first.'
    const hole = { group: groupNamed('Group 2'), number: 4, velocity: false, metric: 'cep' as const }
    const two = subjects.slice(0, 2)
    render(<CompareGrid subjects={two} display={metric} strays={[{ ...hole, subject: 1, of: 1 }]} />)
    expect(lines()).toEqual([
      'B is wider than A.',
      'CEP 0.90 mrad instead of 0.10 mrad: about half of the shots lie in this circle.',
      `CEP: shot 4 of Group 2 (B) ${hint}`,
    ])
    cleanup()
    const ofA = [1, 2].map((subject) => ({ ...hole, group: groupNamed(''), velocity: true, subject, of: 0 }))
    render(<CompareGrid subjects={subjects} display={metric} strays={ofA} />)
    expect(lines()).toEqual(['B and C are wider than A.', `CEP (B, C): velocity 4 of Unnamed group (A) ${hint}`])
  })

  it('names the shot that makes a CEP much larger below the sentence that no difference is shown', () => {
    const subjects = ['A', 'B'].map((label) => ({ label, summary: values(25, bare) }))
    const hole = { group: groupNamed('Group 2'), number: 4, velocity: false, metric: 'cep' as const }
    render(<CompareGrid subjects={subjects} display={metric} strays={[{ ...hole, subject: undefined, of: 1 }]} />)
    expect(lines().slice(-1)).toEqual([
      'CEP: shot 4 of Group 2 (B) lies far from the others and alone makes this value much larger. Look at it first.',
    ])
  })
})

it('has the sums of one discipline out of the most there can be, and no row without a value', () => {
  const subjects = [349, 388].map((rings, i) => ({
    label: 'AB'.charAt(i),
    summary: values(40, { score: { value: si(rings / 40) } }),
    result: { score: { rings, countsTenths: false }, max: 400 },
  }))
  render(<CompareGrid subjects={subjects} display={metric} />)
  const rows = screen.getAllByRole('row').map((r) => r.textContent)
  expect(rows).toEqual(expect.arrayContaining(['Score (of 400)349388+39']))
  expect(rows.some((r) => r?.startsWith('Mean radius'))).toBe(false)
})

const sized = (metres: number) =>
  values(5, {
    extremeSpread: { value: si(2e-4), onTarget: { length: si(0.0002 * metres), distance: si(metres) } },
    cep: undefined,
  })

describe('CompareGrid sizes', () => {
  it('are lengths at one distance, their difference in a column of its own', () => {
    render(
      <CompareGrid
        subjects={[
          { label: 'A', summary: sized(100) },
          {
            label: 'B',
            summary: {
              ...sized(100),
              extremeSpread: { value: si(1e-4), onTarget: { length: si(0.01), distance: si(100) } },
            },
          },
        ]}
        display={us}
      />,
    )
    expect(screen.getByRole('columnheader', { name: 'B − A' })).toBeTruthy()
    expect(screen.getByRole('row', { name: /^Extreme spread/ }).textContent).toBe('Extreme spread (in).787.394−.394')
    expect(screen.queryByText(/^Different distances/)).toBeNull()
  })

  it('are angles at different distances, and say why', () => {
    show(sized(100), sized(50))
    expect(screen.getByRole('row', { name: /^Extreme spread/ }).textContent).toBe('Extreme spread (mrad)0.200.200.00')
    expect(screen.getByText('Different distances, so sizes are angles.')).toBeTruthy()
  })
})

describe('CompareGrid notes', () => {
  it('claims no result for values without a test', () => {
    show(values(10), values(10))
    expect(screen.queryByText(/^(With|In groups of) 3 to 5 shots/)).toBeNull()
    expect(screen.getByText('No difference shown in: CEP. A smaller one can still be there.')).toBeTruthy()
    expect(screen.getByText('Not tested, so no result either way: Extreme spread.')).toBeTruthy()
    expect(screen.getByText(/^Extreme spread and mean radius are not tested: the CEP already tests/)).toBeTruthy()
    expect(screen.queryByText(/^Unequal/)).toBeNull()
  })

  it('says that sizes read low from a group of 3 to 5 shots, and of a session only the mean radius', () => {
    show(values(10), values(5))
    expect(screen.getByText(/^With 3 to 5 shots, mean radius and CEP read low/)).toBeTruthy()
    cleanup()
    // 20 shots, but in groups of 5
    show(values(10), values(20, { groupSizes: [5, 5, 5, 5] }))
    expect(screen.getByText(/^In groups of 3 to 5 shots, the mean radius reads low/)).toBeTruthy()
    expect(screen.queryByText(/^With 3 to 5 shots/)).toBeNull()
  })

  it('says which difference of the velocity means would have shown', () => {
    show(mean(10, 1), mean(10, 1), mean(4, 4))
    // four values tested: t(1 - 0.0125 / 2, 18) = 2.77, times sqrt(1 + 1)
    expect(
      screen.getByText(/velocity means stand out only when measured more than 3\.9 m\/s \(B\) apart\.$/),
    ).toBeTruthy()
    expect(screen.getByText(/^Too few shots or velocities to tell: Velocity mean \(C\)/)).toBeTruthy()
  })

  it('says for whom the shots are too few, not that nothing differs', () => {
    const few = values(3, tested(1e-4, true))
    show(values(10), few, values(10))
    expect(
      screen.getByText(/^Too few shots or velocities to tell: CEP \(B\), Velocity mean \(B, C\)\. Too few means:/),
    ).toBeTruthy()
    expect(screen.getByText('No difference shown in: CEP (C). A smaller one can still be there.')).toBeTruthy()
    expect(screen.getByText(/^Unequal counts: Extreme spread \(B\)\./)).toBeTruthy()
  })
})

const open = () => userEvent.click(screen.getByRole('button', { name: /^Cartridge/ }))
const names = (section: string) =>
  within(screen.getByRole('region', { name: section }))
    .getAllByRole('listitem')
    .map((li) => within(li).getAllByRole('button')[0]?.textContent?.replaceAll('\u00a0', ' ').trim())

const records = [
  { id: 'a', name: '6.5 Creedmoor' },
  { id: 'b', name: '308 Winchester', aliases: ['7.62x51 NATO'] },
  { id: 'c', name: 'Rifle', detail: 'ISSF · 300 m' },
  { id: 'd', name: 'Rifle', detail: 'BDS · 50 m' },
]
const picker = (over: Partial<CatalogPickerProps> = {}) => (
  <CatalogPicker
    label="Cartridge"
    records={records}
    value="a"
    onChange={() => {}}
    favourites={[]}
    onToggleFavourite={() => {}}
    {...over}
  />
)

describe('CatalogPicker in a search', () => {
  it('puts the first sections first among equal matches of a search only', async () => {
    render(picker({ first: [{ title: 'Fits', ids: ['d', 'b'], note: 'By the book.' }] }))
    await open()
    expect(screen.getByText('By the book.')).toBeTruthy()
    // the rest stays below, to pick as before
    expect(names('Fits')).toEqual(['Rifle BDS · 50 m', '308 Winchester'])
    expect(names('All')).toEqual(['6.5 Creedmoor', 'Rifle ISSF · 300 m'])
    await userEvent.type(screen.getByRole('searchbox'), 'rifle')
    expect(names('Found')).toEqual(['Rifle BDS · 50 m Fits', 'Rifle ISSF · 300 m'])
  })

  it('lists a better match of the typed text before one that fits', async () => {
    const similar = [
      { id: 'long', name: '308 Win. Mag.' },
      { id: 'exact', name: '308 Win.' },
    ]
    render(picker({ records: similar, value: undefined, first: [{ title: 'Fits', ids: ['long'] }] }))
    await open()
    await userEvent.type(screen.getByRole('searchbox'), '308 win')
    expect(names('Found')).toEqual(['308 Win.', '308 Win. Mag. Fits'])
  })
})

describe('CatalogPicker', () => {
  it('shows the current value, finds a record by alias and picks it', async () => {
    const onChange = vi.fn<(id: string | undefined) => void>()
    render(picker({ onChange }))
    expect(screen.getByRole('button', { name: 'Cartridge 6.5 Creedmoor' })).toBeTruthy()
    await open()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search Cartridge' }), '7,62×51')
    expect(names('Found')).toEqual(['308 Winchester'])
    await userEvent.click(screen.getByRole('button', { name: '308 Winchester' }))
    expect(onChange).toHaveBeenCalledWith('b')
    expect(screen.queryByRole('dialog')).toBeNull()
    await open()
    await userEvent.type(screen.getByRole('searchbox'), '308{Enter}')
    expect(onChange).toHaveBeenCalledTimes(2)
    await open()
    await userEvent.click(screen.getByRole('button', { name: 'Remove choice' }))
    expect(onChange).toHaveBeenLastCalledWith(undefined)
  })

  it('lists favourites, then recent ones, then the rest, each once and told apart', async () => {
    const onToggleFavourite = vi.fn<(id: string) => void>()
    const first = [
      { title: 'Allowed', ids: ['d'] },
      { title: 'Recent', ids: ['d', 'b', 'gone'] },
    ]
    render(picker({ favourites: ['d'], first, onToggleFavourite }))
    await open()
    expect(names('Favourites')).toEqual(['Rifle BDS · 50 m Allowed'])
    expect(names('Recent')).toEqual(['308 Winchester'])
    expect(names('All')).toEqual(['6.5 Creedmoor', 'Rifle ISSF · 300 m'])
    expect(screen.getByRole('button', { name: '6.5 Creedmoor' }).getAttribute('aria-current')).toBe('true')
    const starred = screen.getByRole('button', { name: 'Favourite: Rifle, BDS · 50 m' })
    expect(starred.getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'Favourite: Rifle, ISSF · 300 m' }))
    expect(onToggleFavourite).toHaveBeenCalledWith('c')
  })

  it('opens from a button of its own, with a section above the favourites', async () => {
    const onChange = vi.fn<(id: string | undefined) => void>()
    const top = { title: 'About 7.8 mm', ids: ['b'] }
    const first = [{ title: 'Allowed', ids: ['b'] }]
    render(picker({ value: undefined, favourites: ['b', 'd'], top, first, action: 'Choose another', onChange }))
    await userEvent.click(screen.getByRole('button', { name: 'Choose another' }))
    const titles = (await screen.findAllByRole('region')).map((r) => r.getAttribute('aria-label'))
    expect(titles).toEqual(['About 7.8 mm', 'Favourites', 'All'])
    expect([names('About 7.8 mm'), names('Favourites')]).toEqual([['308 Winchester Allowed'], ['Rifle BDS · 50 m']])
    await userEvent.click(screen.getByRole('button', { name: '308 Winchester Allowed' }))
    expect(onChange.mock.calls).toEqual([['b']])
  })

  it('waits for its records', () => {
    render(picker({ records: undefined }))
    expect(screen.getByRole('button', { name: 'Cartridge Loading…' }).hasAttribute('disabled')).toBe(true)
  })
})

/** So many shots in a row. */
const some = (n: number) => Array.from({ length: n }, (_, i) => ({ x: mm(i), y: mm(0) }))

const rows = () => screen.getAllByRole('row').slice(1)

describe('ShotTable and VelocityTable', () => {
  const picks = {
    onEdit: vi.fn<(index: number) => void>(),
    onDelete: vi.fn<(index: number) => void>(),
    onFlyer: vi.fn<(index: number, flyer: boolean) => void>(),
    onSelect: vi.fn<(index: number) => void>(),
  }
  beforeEach(() => vi.clearAllMocks())

  it('names flags in words, lights a shot up from its row, and edits, deletes or leaves it out from its buttons', async () => {
    const shots = [
      { x: mm(1), y: mm(2), excluded: true, coldBore: true },
      { x: mm(0), y: mm(0) },
    ]
    render(<ShotTable shots={shots} display={metric} selected={1} {...picks} />)
    expect(
      screen
        .getAllByRole('columnheader')
        .map((h) => h.textContent)
        .slice(1, -1),
    ).toEqual(['X (mm)', 'Y (mm)', 'Flyer'])
    const first = screen.getByRole('row', { name: /^1 ?cold bore ?excluded 1.00 2.00/ })
    expect(screen.getByRole('row', { name: /^2 0.00 0.00/ })).toBeTruthy()
    await userEvent.click(within(first).getByText('1.00'))
    await userEvent.click(screen.getByRole('button', { name: 'Show shot 2 on the target' }))
    expect(picks.onSelect.mock.calls).toEqual([[0], [1]])
    expect(screen.getByRole('button', { name: 'Show shot 2 on the target', pressed: true })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Edit shot 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete shot 1' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Flyer: do not count shot 1' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Flyer: do not count shot 2' }))
    expect(picks.onEdit.mock.calls).toEqual([[1]])
    expect(picks.onDelete.mock.calls).toEqual([[0]])
    expect(picks.onFlyer.mock.calls).toEqual([
      [0, false],
      [1, true],
    ])
    // the buttons do not pick the row out too
    expect(picks.onSelect).toHaveBeenCalledTimes(2)
  })

  it('shows the last five of nine or more, with their own numbers, until all are asked for', async () => {
    const { rerender } = render(<ShotTable shots={some(8)} display={metric} {...picks} />)
    expect(rows()).toHaveLength(8)
    expect(screen.queryByRole('button', { name: /^Show (all|less)/ })).toBeNull()
    rerender(<ShotTable shots={some(9)} display={metric} {...picks} />)
    expect(rows()).toHaveLength(5)
    rerender(<ShotTable shots={some(12)} display={metric} {...picks} />)
    // the number of the shot, and its x
    const firstTwo = () => rows().map((r) => [...r.querySelectorAll('td')].slice(0, 2).map((c) => c.textContent))
    expect(firstTwo()).toEqual([
      ['8', '7.00'],
      ['9', '8.00'],
      ['10', '9.00'],
      ['11', '10.00'],
      ['12', '11.00'],
    ])
    await userEvent.click(screen.getByRole('button', { name: 'Edit shot 8' }))
    expect(picks.onEdit).toHaveBeenCalledWith(7)
    await userEvent.click(screen.getByRole('button', { name: 'Show all 12' }))
    expect(rows()).toHaveLength(12)
    await userEvent.click(screen.getByRole('button', { name: 'Show less' }))
    expect(rows()).toHaveLength(5)
    // one that is picked out on the target is in the list
    rerender(<ShotTable shots={some(12)} display={metric} selected={2} {...picks} />)
    expect(rows()).toHaveLength(12)
  })

  it('lists velocities', async () => {
    const onEdit = vi.fn<(index: number) => void>()
    const velocities = [
      { velocity: ms(810), coldBore: true },
      { velocity: ms(90), excluded: true },
    ]
    render(<VelocityTable velocities={velocities} display={metric} onEdit={onEdit} />)
    expect(screen.getByRole('row', { name: /^1 ?cold bore 810 / })).toBeTruthy()
    expect(screen.getByRole('row', { name: /^2 ?excluded 90 / })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Edit velocity 2' }))
    expect(onEdit.mock.calls).toEqual([[1]])
  })
})

describe('CatalogPicker with groups', () => {
  it('shows the group chosen above the other sections, which stay whole, and first in a search; one not in the row changes nothing', async () => {
    const onChange = vi.fn<(group: string) => void>()
    const grouped = [
      { id: 'a', name: 'Rifle 1', group: 'BDS', near: 0 },
      { id: 'b', name: 'Rifle 2', group: 'BKV', near: 1 },
      { id: 'c', name: 'Rifle 3', group: 'BDS', near: 0 },
      { id: 'd', name: 'Rifle 4', group: 'BKV', near: 1 },
      { id: 'e', name: 'Rifle 5', group: 'NRA', near: 3 },
      { id: 'f', name: 'Combi Air', group: 'BDS', near: 0 },
      { id: 'g', name: 'Combined Air', group: 'BKV', near: 1 },
    ]
    const top = { title: 'Fits', ids: ['c', 'd', 'e'] }
    const of = (value: string) => {
      const row = { label: 'Federation', names: ['BDS', 'BKV', 'IBU'], value, onChange }
      return picker({ records: grouped, value: 'a', top, groups: row })
    }
    const { rerender } = render(of('BKV'))
    await userEvent.click(screen.getByRole('button', { name: 'Cartridge Rifle 1' }))
    const row = await screen.findByRole('radiogroup', { name: 'Federation' })
    const chips = within(row).getAllByRole<HTMLInputElement>('radio')
    // none for a federation without a record
    expect(chips.map((c) => [c.value, c.checked])).toEqual([
      ['', false],
      ['BKV', true],
      ['BDS', false],
    ])
    expect(names('BKV')).toEqual(['Rifle 2', 'Rifle 4 Fits', 'Combined Air'])
    expect(names('Fits')).toEqual(['Rifle 3', 'Rifle 4', 'Rifle 5'])
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['BKV', 'Fits'])
    // before one shot by, even where that has the whole word
    await userEvent.type(screen.getByRole('searchbox'), 'combi')
    expect(names('Found')).toEqual(['Combined Air', 'Combi Air'])
    await userEvent.clear(screen.getByRole('searchbox'))
    await userEvent.type(screen.getByRole('searchbox'), 'rifle')
    // a record of a section is as near as one shot by, whatever its federation
    expect(names('Found')).toEqual(['Rifle 4 Fits', 'Rifle 2', 'Rifle 3 Fits', 'Rifle 5 Fits', 'Rifle 1'])
    await userEvent.click(within(row).getByRole('radio', { name: 'BDS' }))
    expect(onChange).toHaveBeenCalledWith('BDS')
    rerender(of('NRA'))
    // in a section too the order of the records decides, not that of its ids
    expect(names('Found')).toEqual(['Rifle 3 Fits', 'Rifle 4 Fits', 'Rifle 5 Fits', 'Rifle 1', 'Rifle 2'])
    await userEvent.clear(screen.getByRole('searchbox'))
    expect(names('All')).toEqual(['Rifle 1', 'Rifle 2', 'Combi Air', 'Combined Air'])
  })
})
