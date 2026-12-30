import {
  emptyShotbookFile,
  type Group,
  newGroup,
  newSession,
  type Session,
  type ShotbookFile,
  today,
  withDiscipline,
  withField,
  withSession,
} from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { movedTo, sheetGoal, updateUnsaved, withOfNumber, withSheet, withUnsaved } from '../src/save-unsaved.ts'
import { groupOf, setUnsaved, unsavedIn, unsavedNow } from '../src/unsaved.ts'

const group = (id: string, over: Partial<Group> = {}): Group => ({ ...newGroup(id, id), ...over })
const session = (id: string, over: Partial<Session>): Session => ({ ...newSession(id), ...over })
const fileOf = (...sessions: Session[]): ShotbookFile => ({ ...emptyShotbookFile(), sessions })
const name = (n: number) => `Group ${n}`
/** As a group of a test: it has no discipline. */
const bare = ({ disciplineId: _, ...rest }: Group): Group => rest

const old = session('old', { date: '2020-01-01', cartridgeId: 'x', groups: [group('a')] })
const last = session('last', { date: '2020-02-01', groups: [group('a', { faceId: 'f' }), group('b')] })

it('starts with an empty group in a new session of today', () => {
  const own = unsavedIn(fileOf(last, old), 'camera', name)
  const { session: made, groupId } = own
  expect(own).toMatchObject({ start: 'camera', from: undefined, isChanged: false })
  expect(made).toEqual({ id: made.id, date: today(), groups: [newGroup(groupId, 'Group 1')] })
})

it('starts in the session the user comes from, also an older one, and in one of today once that is gone', () => {
  const now = session('now', {})
  const inFile = fileOf(now, last)
  const own = unsavedIn(inFile, 'camera', name, { from: 'last' })
  expect(own.session).toEqual({ ...last, groups: [...last.groups, newGroup(own.groupId, 'Group 3')] })
  expect(unsavedIn(inFile, 'camera', name, { from: 'gone' }).session.id).toBe('now')
})

it('goes to the session of the day of its photo, else to a new one of that day, but stays in the one the user comes from', () => {
  const now = session('now', {})
  const inFile = fileOf(old, now, last)
  expect(unsavedIn(inFile, 'camera', name, { day: '2020-01-01' }).session.id).toBe('old')
  expect(unsavedIn(inFile, 'camera', name, { from: 'last', day: '2020-01-01' }).session.id).toBe('last')
  const made = unsavedIn(inFile, 'camera', name, { day: '2020-03-01' }).session
  expect(made).toMatchObject({ date: '2020-03-01', groups: [{ name: 'Group 1' }] })
  expect(inFile.sessions.map((s) => s.id)).not.toContain(made.id)
})

it('sets what holds for several photos, but leaves a session its own discipline', () => {
  const setup = { cartridgeId: 'c', distance: si<'length'>(50), disciplineId: 'd' }
  const pistol = session('pistol', { disciplineId: 'p', groups: [group('a', { disciplineId: 'p' })] })
  const own = unsavedIn(fileOf(pistol), 'camera', name, { setup })
  expect(groupOf(own)).toMatchObject({ ...setup, disciplineId: 'p' })
  expect(own.session.groups[0]).toEqual(pistol.groups[0])
  const fresh = unsavedIn(fileOf(), 'camera', name, { setup })
  expect(groupOf(fresh)).toMatchObject(setup)
  // the next target of the session is offered the same
  expect(fresh.session).toMatchObject(setup)
  expect(fresh.isChanged).toBe(false)
  // the discipline would hold for the targets that are there already
  const open = session('open', { groups: [group('a')] })
  const beside = unsavedIn(fileOf(open), 'camera', name, { setup })
  expect(beside.session.groups[0]).toEqual(open.groups[0])
  expect(groupOf(beside)).toMatchObject({ cartridgeId: 'c', distance: 50 })
  expect(groupOf(beside)).not.toHaveProperty('disciplineId')
})

it('takes the group to another session with what the user set for it, and names it anew unless the user did', () => {
  const own = unsavedIn(fileOf(), 'camera', name)
  const set = (over: Partial<Group>) => {
    const changed = { ...newGroup(own.groupId, 'Group 1'), ...over }
    return { ...own, session: { ...own.session, groups: [changed] } }
  }
  const now = session('now', { groups: [group('a')] })
  const moved = movedTo(set({ faceId: 'f', distance: si<'length'>(25) }), now, name)
  expect(moved.session).toEqual({
    ...now,
    // for the next group
    distance: 25,
    groups: [...now.groups, { ...newGroup(own.groupId, 'Group 2'), faceId: 'f', distance: 25 }],
  })
  expect(groupOf(movedTo(set({ name: 'Cold' }), now, name))?.name).toBe('Cold')
})

it('takes over the discipline of its session, but takes none along to another one', () => {
  const pistol = session('pistol', { disciplineId: 'p', groups: [group('a', { disciplineId: 'p' })] })
  const own = unsavedIn(fileOf(pistol), 'camera', name, { from: 'pistol' })
  expect(groupOf(own)?.disciplineId).toBe('p')
  expect(groupOf(movedTo(own, session('none', {}), name, pistol))?.disciplineId).toBeUndefined()
  const rifle = session('rifle', { disciplineId: 'r' })
  const there = movedTo(own, rifle, name, pistol)
  expect(groupOf(there)?.disciplineId).toBe('r')
  // one the user picked for the photo of a new session does go along, to a session without one
  const { session: made, ...rest } = unsavedIn(fileOf(), 'camera', name)
  const picked = { ...rest, session: withDiscipline(made, 'x') }
  expect(groupOf(movedTo(picked, session('none', {}), name))?.disciplineId).toBe('x')
})

it('goes into its session as that is now, or adds the session where there is none', () => {
  const now = session('now', { groups: [group('a')] })
  const own = unsavedIn(fileOf(last, now), 'camera', name)
  const shot = group(own.groupId, { cartridgeId: 'c' })
  // another group was added to the session meanwhile
  const later = { ...now, groups: [...now.groups, group('b')] }
  expect(withUnsaved(fileOf(last, later), own, shot).sessions).toEqual([
    last,
    { ...later, groups: [...later.groups, shot] },
  ])
  // a discipline set with the photo open holds for them all
  const set = { ...own, session: withDiscipline(own.session, 'd') }
  const saved = withUnsaved(fileOf(now), set, { ...shot, disciplineId: 'd' }).sessions[0]
  expect(saved?.groups.map((g) => g.disciplineId)).toEqual(['d', 'd'])
  // another file was opened meanwhile: the groups of the other file stay out of it
  expect(withUnsaved(fileOf(old), own, shot).sessions).toEqual([old, { ...own.session, groups: [shot] }])
})

it('puts a ladder in a session of its own on a day that has another one, and a second photo of it in the same', () => {
  const pistol = session('pistol', { disciplineId: 'p', groups: [group('a', { disciplineId: 'p' })] })
  const own = unsavedIn(fileOf(pistol), 'camera', name)
  const first = groupOf(own) ?? group('')
  const shot = [{ ...first, distance: si<'length'>(100) }, group('l2')]
  const { file, session: ladder } = withSheet(fileOf(pistol), own, { of: 'ladder', groups: shot })
  expect(file.sessions).toEqual([pistol, ladder])
  expect(ladder).toMatchObject({ date: today(), test: 'ladder', distance: 100 })
  expect(ladder?.groups.map((g) => [g.id, g.disciplineId])).toEqual([
    [first.id, undefined],
    ['l2', undefined],
  ])
  const again = unsavedIn(file, 'camera', name, { from: ladder?.id ?? '' })
  const more = [groupOf(again) ?? group(''), group('l4')]
  const after = withSheet(file, again, { of: 'ladder', groups: more })
  expect(after.file.sessions).toEqual([pistol, { ...ladder, groups: [...shot.map(bare), ...more] }])
  // a photo from outside does not go into the ladder
  expect(unsavedIn(after.file, 'camera', name).session.id).toBe('pistol')
  expect(unsavedIn(fileOf(session('l', { test: 'ladder' })), 'camera', name).session.id).not.toBe('l')
})

it('goes on from the highest number of a test, as a point without holes leaves one out', () => {
  const now = session('now', { test: 'ladder', groups: ['Group 1', 'Gruppe 3', 'Group 4', 'own'].map((g) => group(g)) })
  expect(sheetGoal(now, 'own', 'ladder')).toEqual({ isNew: false, firstNumber: 5 })
})

it('adds several groups that nothing ties together to the session of the photo', () => {
  const now = session('now', { groups: [group('a')] })
  const own = unsavedIn(fileOf(now), 'camera', name)
  const made = [groupOf(own) ?? group(''), group('b')]
  const { file } = withSheet(fileOf(now), own, { of: 'several', groups: made })
  expect(file.sessions).toEqual([{ ...now, groups: [...now.groups, ...made] }])
})

it('saves no ammunition for a number left open in a test of ammunition, though the group of the photo has one', () => {
  const set = group('a', { ammunitionId: 'list:x', lot: '7' })
  expect(withOfNumber(set, 'ammunition', {})).toEqual({ ...group('a'), leftOpen: ['ammunitionId'] })
  // nor the lot of that one for a number that was given the same
  expect(withOfNumber(set, 'ammunition', { ammunitionId: 'list:x' })).toEqual(group('a', { ammunitionId: 'list:x' }))
  const own = { ammunitionId: 'own', lot: '8' }
  expect(withOfNumber(set, 'ammunition', own)).toEqual(group('a', own))
  expect(withOfNumber(set, 'ladder', {})).toBe(set)
})

it('tells that something was set, and not where that changes nothing', () => {
  const own = unsavedIn(fileOf(), 'camera', name)
  setUnsaved(own)
  updateUnsaved((f) => f)
  expect(unsavedNow()).toBe(own)
  updateUnsaved((f) => withSession(f, own.session.id, (s) => withField(s, 'notes', 'Gusty')))
  expect(unsavedNow()).toMatchObject({ isChanged: true, session: { notes: 'Gusty' } })
  setUnsaved(undefined)
  updateUnsaved((f) => withSession(f, own.session.id, (s) => withField(s, 'notes', 'Calm')))
  expect(unsavedNow()).toBeUndefined()
})
