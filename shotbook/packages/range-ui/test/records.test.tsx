import {
  findById,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
} from '@rangefoundry/range-catalog'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DisciplineRecord, FaceRecord, FederationRecord, OtherNames, type RecordLink } from '../src/index.ts'
import { metric, render } from './render.tsx'

const [faces, disciplines, federations] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadFederations()])
const link: RecordLink = (kind, { id, name }) => <a href={`#/${kind}/${id}`}>{name}</a>

const need = <T,>(record: T | undefined): T => {
  if (!record) throw new Error('not in the catalogue')
  return record
}
const federation = (id: string) => findById(federations, id)

const faceProps = (id: string) => ({ face: need(findById(faces, id)), federation: undefined, display: metric, link })

describe('FaceRecord', () => {
  it('has the drawing, every ring with its width and the rules of its federation', () => {
    const face = need(findById(faces, 'issf-10m-air-rifle'))
    render(<FaceRecord face={face} federation={federation('issf')} display={metric} link={link} />)
    expect(screen.getByRole('group', { name: `Face ${face.name}` })).toBeTruthy()
    expect(screen.getByRole('row', { name: '10 0.50 mm' })).toBeTruthy()
    expect(screen.queryByText('Height')).toBeNull()
    expect(screen.getByRole('row', { name: 'Scoring Can be scored in tenths' })).toBeTruthy()
    const rules = screen.getByRole('link', { name: /opens in a new tab/ })
    expect(rules.getAttribute('target')).toBe('_blank')
    expect(rules.getAttribute('href')).toBe(federation('issf')?.rules)
  })

  it('calls the inner ring an inner ten only inside a 10', () => {
    const { rerender } = render(<FaceRecord {...faceProps('issf-10m-air-rifle')} />)
    expect(screen.getByRole('row', { name: /^Inner ten / })).toBeTruthy()
    rerender(<FaceRecord {...faceProps('bdmp-nr3')} />)
    expect(screen.getByRole('row', { name: /^Inner ring / })).toBeTruthy()
    expect(screen.queryByText('Inner ten')).toBeNull()
  })

  it('has the heights of oval rings', () => {
    const face = need(findById(faces, 'bdmp-1500-reduced'))
    render(<FaceRecord face={face} federation={undefined} display={metric} link={link} />)
    expect(screen.getByRole('row', { name: '10 50.00 mm 75.00 mm' })).toBeTruthy()
  })

  it.each([
    ['bds-z18-pg', '450.00 × 365.00 mm', 36, '5 38.10 mm'],
    ['bdmp-nr6', '420.00 × 297.00 mm', 29, '5 36.00 mm'],
  ])('has the size, every bull and the rings of the sheet %s', (id, size, bulls, ring) => {
    render(<FaceRecord face={need(findById(faces, id))} federation={undefined} display={metric} link={link} />)
    for (const name of [`Sheet ${size}`, `Bulls ${bulls}`, ring]) expect(screen.getByRole('row', { name })).toBeTruthy()
  })
})

describe('DisciplineRecord', () => {
  it('has what the rules state and a link to the face', () => {
    const discipline = need(findById(disciplines, 'bdmp-1500-carbine'))
    render(
      <DisciplineRecord
        discipline={discipline}
        federation={federation('bdmp')}
        faces={faces}
        display={metric}
        link={link}
      />,
    )
    expect(screen.getByRole('row', { name: 'Distance 50 m/yd' })).toBeTruthy()
    expect(screen.getByRole('row', { name: 'Firearm Rifle' })).toBeTruthy()
    expect(screen.getByRole('row', { name: 'Sighting shots Unlimited' })).toBeTruthy()
    expect(screen.getByRole('row', { name: /^Scoring Ring the hole touches/ })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'BDMP-Scheibe BDMP 1500 reduziert' }).getAttribute('href')).toBe(
      '#/faces/bdmp-1500-reduced',
    )
  })
})

it.each([
  ['issf-50m-rifle-3-positions', 'Scoring Ring the hole touches'],
  ['issf-50m-rifle-prone', 'Scoring Ring the hole touches, in tenths'],
])('says of %s, on a face that allows tenths, whether its rules count them', (id, name) => {
  render(
    <DisciplineRecord
      discipline={need(findById(disciplines, id))}
      federation={federation('issf')}
      faces={faces}
      display={metric}
      link={link}
    />,
  )
  expect(screen.getAllByRole('row', { name }).length).toBeGreaterThan(0)
})

it('names a pellet in the language of the user, and folds its names in others', async () => {
  const { aliases = [] } = need(findById(await loadCartridges(), '4-5-mm-diabolo'))
  render(<OtherNames names={aliases} />)
  expect(screen.getByText('Also called cal. .177, air rifle, air pistol, pellets, air gun')).toBeTruthy()
  const folded = screen.getByText(`More names (${aliases.length - 5})`).closest('details')
  expect(folded?.open).toBe(false)
  expect(folded?.textContent).toContain('śrut')
})

describe('FederationRecord', () => {
  it('leaves out a link the catalogue does not have', () => {
    render(<FederationRecord federation={need(federation('dfs'))} disciplines={3} faces={2} />)
    expect(screen.getByText('Website')).toBeTruthy()
    expect(screen.queryByText('Rules')).toBeNull()
  })
})
