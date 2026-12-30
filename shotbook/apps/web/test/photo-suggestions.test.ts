import {
  loadCartridgeRules,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
} from '@rangefoundry/range-catalog'
import {
  type Group,
  newGroup,
  newSession,
  type OwnFace,
  offered,
  type Session,
  type Setup,
  type ShotbookFile,
  suggestionsFor,
  withGroupSetup,
} from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { suggestsFor } from '../src/photo/used-federations.ts'
import {
  confirmedWith,
  photoSources,
  photoSuggestions,
  type Seen,
  withConfirmed,
  withPhotoGaps,
} from '../src/photo-suggestions.ts'

const catalog = {
  cartridges: await loadCartridges(),
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  rules: await loadCartridgeRules(),
}
const group = newGroup('g', 'Group 1')
const empty = newSession('s')
const suggested = (faceId?: string, over: Partial<Group> = {}) =>
  photoSuggestions({ ...group, ...over }, empty, faceId === undefined ? undefined : { faceId }, catalog)

const precision = 'issf-25m-precision-50m-pistol'
const said: Setup = { cartridgeId: '9-mm-luger', distance: si<'length'>(25), disciplineId: 'bdmp-dp-1' }
const session: Session = { ...empty, ...said }
const beside = (seen: Seen | undefined, over: Partial<Group> = {}) =>
  photoSuggestions({ ...group, ...over }, session, seen, catalog)

it('suggests nothing while the photo shows no face', () => {
  expect(suggested()).toEqual({})
  expect(suggested(undefined, { faceId: 'issf-50m-rifle' })).toEqual({})
})

it('suggests the distance only of a face shot at one, and the discipline only where one alone is shot on it', () => {
  // 25 m and 50 m, with many disciplines
  expect(suggested('issf-25m-precision-50m-pistol')).toEqual({ faceId: 'issf-25m-precision-50m-pistol' })
  const distancesOf = (id: string) =>
    new Set([
      ...catalog.faces.filter((f) => f.id === id).flatMap((f) => f.events.map((e) => e.distance.value)),
      ...catalog.disciplines
        .filter((d) => d.targets.some((t) => t.faceId === id && !t.eventId))
        .map((d) => d.distance.value),
    ])
  const usesOf = (id: string) => catalog.disciplines.filter((d) => d.targets.some((t) => t.faceId === id))
  const alone = catalog.faces.find((f) => usesOf(f.id).length === 1 && distancesOf(f.id).size === 1)
  if (!alone) throw new Error('no face with one discipline and one distance')
  expect(suggested(alone.id)).toEqual({
    faceId: alone.id,
    distance: [...distancesOf(alone.id)].map((mm) => mm / 1000)[0],
    disciplineId: usesOf(alone.id)[0]?.id,
  })
  // the user has said so or left it open
  const cleared = withGroupSetup(newGroup('g', 'Group 1'), { distance: undefined })
  expect(photoSuggestions(cleared, empty, { faceId: alone.id }, catalog)).not.toHaveProperty('distance')
})

it('suggests the discipline of a foreign federation only once the user has shot by it', async () => {
  const lists = { ...catalog, federations: await loadFederations() }
  const inGermany = (sessions: Session[]) => {
    const isNear = suggestsFor(file(sessions), lists, 'DE')
    return photoSuggestions(group, empty, { faceId: 'ssz-10m-rifle-youth-8-55' }, { ...catalog, isNear }).disciplineId
  }
  expect(inGermany([])).toBeUndefined()
  // a face the photo has suggested, and the user confirmed, is no discipline
  expect(inGermany([{ ...empty, groups: [{ ...group, faceId: 'ssz-10m-rifle-youth-8-55' }] }])).toBeUndefined()
  expect(inGermany([{ ...empty, disciplineId: 'ssz-slavia-30' }])).toBe('ssz-slavia-30')
})

it('suggests no other face than the one the user set, and nothing from the one on the photo then', () => {
  expect(suggested('issf-10m-air-rifle', { faceId: 'issf-50m-rifle' })).toEqual({})
})

it('suggests of the session only the cartridge and the distance beside the photo, once it is searched, but for what the user said of the group', () => {
  const { disciplineId: _, ...ofSession } = said
  expect(beside(undefined)).toEqual({})
  expect(beside({ faceId: precision, bullet: 0.00903 })).toEqual({ ...ofSession, faceId: precision })
  // no target was found: its discipline gives none
  expect(beside({})).toEqual(ofSession)
  expect(beside({ faceId: precision }, { distance: si<'length'>(25), leftOpen: ['cartridgeId'] })).toEqual({
    faceId: precision,
  })
})

it("does not suggest a cartridge of the session's that makes other holes", () => {
  expect(beside({ faceId: precision, bullet: 0.0045 })).not.toHaveProperty('cartridgeId')
  // .40 to .45 is too near to 9 mm to tell
  expect(beside({ faceId: precision, bullet: 0.0109 })).toHaveProperty('cartridgeId')
})

it('offers what the target before was shot with only where it is usual on the target of the photo, and what the user set always', () => {
  const rifle = 'issf-50m-rifle'
  const { disciplineId: _, ...ofSession } = said
  const after = (values: Setup, seen: Seen, now = session) =>
    photoSuggestions(group, { ...now, groups: [{ ...group, id: 'b', faceId: precision, ...values }] }, seen, catalog)
  // neither 9 mm nor 25 m is likely on it, though a few disciplines allow them
  expect(after(ofSession, { faceId: rifle })).toEqual({ faceId: rifle })
  expect(after(ofSession, { faceId: precision })).toEqual({ ...ofSession, faceId: precision })
  // the face is a guess, and may be the other one
  expect(after(ofSession, { faceId: rifle, others: [precision] })).toEqual({ ...ofSession, faceId: rifle })
  // set for the next target, which the one before was not shot with
  expect(after({ ...ofSession, distance: si<'length'>(50) }, { faceId: rifle })).toEqual({
    faceId: rifle,
    distance: 25,
  })
  expect(beside({ faceId: rifle })).toEqual({ ...ofSession, faceId: rifle })
  // shot so before in this session: no rule says better
  const before: Group = { ...group, id: 'b', faceId: rifle, cartridgeId: '9-mm-luger', distance: si<'length'>(25) }
  const now = { ...session, groups: [before] }
  expect(photoSuggestions(group, now, { faceId: rifle }, catalog)).toEqual({
    faceId: rifle,
    cartridgeId: '9-mm-luger',
    distance: 25,
  })
})

/** Where the values come from that are offered beside a photo after a group with `before`. */
function from(seen: Seen, own: Partial<Group> = {}, before: Setup = {}) {
  const now = { ...session, groups: [{ ...group, id: 'b', ...before }] }
  const mine = { ...group, ...own }
  const shown = photoSuggestions(mine, now, seen, catalog)
  const all = photoSources(shown, mine, now, seen)
  return Object.fromEntries(Object.keys(shown).map((key) => [key, all[key as keyof typeof all]]))
}

it('says where each value beside a photo comes from', () => {
  expect(from({ faceId: precision }, {}, { cartridgeId: '9-mm-luger', distance: si<'length'>(50) })).toEqual({
    faceId: 'photo',
    cartridgeId: 'before',
    distance: 'session',
  })
  // a face that is shot at one distance, in one discipline
  expect(from({ faceId: 'bdmp-nr6' }, { leftOpen: ['cartridgeId', 'distance'] })).toMatchObject({
    disciplineId: 'face',
  })
  expect(from({}, { disciplineId: 'issf-50m-rifle-prone' })).toMatchObject({ faceId: 'discipline' })
})

it('offers a face the user has cleared only where the photo of the group shows it, and says so', () => {
  const alone = 'bdmp-nr6'
  const shots = [{ x: si<'length'>(0), y: si<'length'>(0) }]
  const cleared = withGroupSetup({ ...group, shots, faceId: alone }, { faceId: undefined })
  expect(cleared).toMatchObject({ suggestedFaceId: alone, leftOpen: ['faceId'] })
  // neither the note of it, nor the target before, nor the discipline says it again
  const now = { ...empty, groups: [{ ...group, id: 'b', faceId: alone }, cleared] }
  for (const seen of [undefined, {}]) expect(photoSuggestions(cleared, now, seen, catalog)).toEqual({})
  const prone = { ...cleared, disciplineId: 'issf-50m-rifle-prone' }
  expect(photoSuggestions(prone, now, {}, catalog)).not.toHaveProperty('faceId')
  const seen = { faceId: alone }
  const shown = photoSuggestions(cleared, now, seen, catalog)
  expect(shown).toEqual(suggested(alone))
  expect(photoSources(shown, cleared, now, seen)).toMatchObject({ faceId: 'photo' })
  // the photo shows another
  expect(photoSuggestions(cleared, now, { faceId: precision }, catalog)).toEqual({ faceId: precision })
})

const file = (sessions: Session[]): ShotbookFile => ({ format: 'shotbook', version: 11, sessions })

it('leaves open what the photo did not suggest once the shots are saved, and what an earlier group would say otherwise', () => {
  const photo: Group = { ...group, faceId: precision }
  const before: Group = { ...group, id: 'b', cartridgeId: '308-win' }
  const left = (groups: Group[], shown: Setup, own: Setup = said) => {
    const now = { ...empty, ...own, groups: [...groups, photo] }
    return withPhotoGaps({ file: file([now]), session: now, disciplines: catalog.disciplines }, photo, shown).leftOpen
  }
  expect(left([], said)).toBeUndefined()
  expect(left([], {}, {})).toEqual(['cartridgeId', 'distance', 'disciplineId'])
  const { cartridgeId: _, ...rest } = said
  expect(left([before], rest, rest)).toEqual(['cartridgeId'])
  expect(left([], { distance: si<'length'>(25) })).toEqual(['cartridgeId', 'disciplineId'])
})

it('leaves the face of a saved photo group to be asked for, unless the user left it open or a photo says it', () => {
  const several = 'issf-25m-centre-fire-pistol'
  const shots = [{ x: si<'length'>(0), y: si<'length'>(0) }]
  const earlier: Group = { ...group, id: 'b', faceId: 'issf-10m-air-rifle' }
  const saved = (own: Partial<Group>, disciplineId: string | undefined, shown: Setup) => {
    const photo: Group = { ...group, shots, ...own }
    const now: Session = { ...empty, ...(disciplineId !== undefined && { disciplineId }), groups: [earlier, photo] }
    const { disciplines } = catalog
    const next = withPhotoGaps({ file: file([now]), session: now, disciplines }, photo, shown)
    return { open: next.leftOpen, faceId: offered(suggestionsFor(file([now]), now, next, disciplines), next).faceId }
  }
  const rest = ['cartridgeId', 'distance']
  expect(saved({}, several, { disciplineId: several })).toEqual({ open: rest, faceId: undefined })
  // the user closed the question on the photo
  expect(saved({ leftOpen: ['faceId'] }, several, { disciplineId: several }).open).toEqual([
    'cartridgeId',
    'faceId',
    'distance',
  ])
  expect(saved({}, undefined, {}).open).toContain('faceId')
  expect(saved({ suggestedFaceId: precision }, several, { disciplineId: several })).toEqual({
    open: rest,
    faceId: precision,
  })
  // a photo with a face was replaced by one without: its suggestion no longer counts
  expect(saved({}, 'issf-50m-rifle-prone', { disciplineId: 'issf-50m-rifle-prone', faceId: precision })).toEqual({
    open: rest,
    faceId: 'issf-50m-rifle',
  })
})

it('suggests nothing on a saved photo group that an earlier group or an older session says only later', () => {
  const photo: Group = { ...group, faceId: precision }
  const first: Group = { ...group, id: 'b', faceId: precision }
  const now: Session = { ...empty, groups: [first, photo] }
  const saved = withPhotoGaps({ file: file([now]), session: now, disciplines: catalog.disciplines }, photo, {})
  const later = (sessions: (s: Session) => Session[], before: Group = first) => {
    const then = { ...now, groups: [before, saved] }
    return offered(suggestionsFor(file(sessions(then)), then, saved), saved)
  }
  for (const [key, value] of Object.entries(said)) expect(later((s) => [s], { ...first, [key]: value })).toEqual({})
  expect(later((s) => [{ ...empty, id: 'old', date: '2020-01-01', ...said }, s])).toEqual({})
})

it('suggests the only face of the discipline set on the group once the search has ended without a face, and keeps it after saving', () => {
  const targetsOf = (id: string) => new Set(catalog.disciplines.find((d) => d.id === id)?.targets.map((t) => t.faceId))
  const [prone, centreFire] = ['issf-50m-rifle-prone', 'issf-25m-centre-fire-pistol']
  expect([targetsOf(prone).size, targetsOf(centreFire).size]).toEqual([1, 2])
  const [faceId] = targetsOf(prone)
  const now: Session = { ...empty, disciplineId: prone }
  const face = (g: Partial<Group>, seen: Seen | undefined) =>
    photoSuggestions({ ...group, ...g }, now, seen, catalog).faceId
  // that of the session says nothing of the photo
  expect(face({}, {})).toBeUndefined()
  expect(face({ disciplineId: prone }, undefined)).toBeUndefined()
  expect(face({ disciplineId: prone }, {})).toBe(faceId)
  expect(face({ disciplineId: prone }, { faceId: precision })).toBe(precision)
  // the user says which of several, or that it stays open
  expect(face({ disciplineId: centreFire }, {})).toBeUndefined()
  expect(face({ disciplineId: prone, leftOpen: ['faceId'] }, {})).toBeUndefined()

  const earlier: Group = { ...group, id: 'b', faceId: precision }
  const mine: Group = { ...group, disciplineId: prone }
  const then: Session = { ...now, groups: [earlier, mine] }
  const saved = withPhotoGaps(
    { file: file([then]), session: then, disciplines: catalog.disciplines },
    mine,
    photoSuggestions(mine, then, {}, catalog),
  )
  expect(saved.leftOpen).toEqual(['cartridgeId'])
  expect(offered(suggestionsFor(file([then]), then, saved, catalog.disciplines), saved).faceId).toBe(faceId)
})

it('never suggests an own target from an earlier group, on the photo or after saving, and keeps the one the photo shows', () => {
  const [size, black] = [si<'length'>(0.05), si<'length'>(0.1)]
  const own: OwnFace = { id: 'own', name: 'Club', rings: [{ value: 10, diameter: size }], blackDiameter: black }
  const photo: Group = { ...group, shots: [{ x: si<'length'>(0), y: si<'length'>(0) }] }
  const before: Group = { ...group, id: 'b', faceId: own.id }
  const now: Session = { ...empty, groups: [before, photo] }
  const old: Session = { ...empty, id: 'old', date: '2020-01-01', groups: [before] }
  const book: ShotbookFile = { ...file([old, now]), faces: [own] }
  const laterOf = (seen: Seen, ofSession: Setup = {}, ofGroup: Setup = {}) => {
    const mine: Group = { ...photo, ...ofGroup }
    const at: Session = { ...now, ...ofSession, groups: [before, mine] }
    const { disciplines } = catalog
    const shown = photoSuggestions(mine, at, seen, catalog)
    const seenOn = seen.faceId === undefined ? mine : { ...mine, suggestedFaceId: seen.faceId }
    const saved = withPhotoGaps({ file: book, session: at, disciplines }, seenOn, shown)
    return [shown.faceId, offered(suggestionsFor(book, at, saved, disciplines), saved).faceId]
  }
  expect(laterOf({})).toEqual([undefined, undefined])
  // shot on two faces: it is asked which
  const [centreFire, prone] = [
    { disciplineId: 'issf-25m-centre-fire-pistol' },
    { disciplineId: 'issf-50m-rifle-prone' },
  ]
  expect(laterOf({}, {}, centreFire)).toEqual([undefined, undefined])
  expect(laterOf({}, {}, prone)).toEqual(['issf-50m-rifle', 'issf-50m-rifle'])
  // the discipline of the session gives a photo no face, nor after saving
  expect(laterOf({}, prone)).toEqual([undefined, undefined])
  expect(laterOf({ faceId: own.id })).toEqual([own.id, own.id])
})

it('offers beside a photo the distance of the next stage, and asks for it again once the shots are saved without', () => {
  const photo: Group = { ...group, disciplineId: 'bds-1201' }
  const now: Session = { ...empty, distance: si<'length'>(25), groups: [photo] }
  expect(photoSuggestions(photo, now, {}, catalog).distance).toBe(5)
  const book = { file: file([now]), session: now, disciplines: catalog.disciplines }
  expect(withPhotoGaps({ ...book, hasStages: true }, photo, {}).leftOpen).not.toContain('distance')
  expect(withPhotoGaps(book, photo, {}).leftOpen).toContain('distance')
})

it('confirms with the shots what is suggested, but nothing that the holes, the face or the discipline contradict', () => {
  const distance = si<'length'>(25)
  const noWeapon: Setup = { faceId: precision, cartridgeId: '9-mm-luger', distance }
  const all: Setup = { ...noWeapon, weaponId: 'w' }
  const shotAt: Session = { ...empty, distance }
  const withShots = (seen: Seen, now: Session = shotAt, own = group, suggestion = all) =>
    confirmedWith({ session: now, group: own }, seen, suggestion, catalog)
  // a weapon only as on the target before, with the same face
  expect(withShots({ faceId: precision })).toEqual(noWeapon)
  // a distance that only goes with the face nobody has said
  expect(withShots({ faceId: precision }, empty)).toEqual({ faceId: precision, cartridgeId: '9-mm-luger' })
  const before: Group = { ...group, id: 'before', faceId: precision, weaponId: 'w' }
  expect(withShots({ faceId: precision }, { ...shotAt, groups: [before, group] })).toEqual(all)
  expect(withShots({ faceId: precision }, { ...shotAt, groups: [group, before] })).toEqual(noWeapon)
  // a lot only as on the target before, never that of a later one
  const listed = { id: 'list:a', name: 'Match', kind: 'factory' as const, retired: true as const }
  const own = { ...before, ammunitionId: listed.id }
  for (const lot of [{ lot: 'FIRST' }, {}]) {
    const groups = [{ ...own, ...lot }, group, { ...own, id: 'after', lot: 'LAST' }]
    const now = { ...empty, ammunitionId: listed.id, lot: 'LAST', groups }
    const shown = photoSuggestions(group, now, { faceId: precision }, { ...catalog, ammunition: [listed] })
    expect(shown.lot).toBe(lot.lot)
    const kept = withConfirmed(group, withShots({ faceId: precision }, now, group, shown))
    expect([kept.ammunitionId, kept.lot]).toEqual([listed.id, lot.lot])
  }
  // holes of another bullet
  expect(withShots({ faceId: precision, bullet: 0.0056 })).toEqual({ faceId: precision, distance })
  // the photo shows another face than the one suggested, or the group has one
  expect(withShots({ faceId: 'issf-50m-rifle' }).faceId).toBeUndefined()
  expect(withShots({ faceId: precision }, empty, { ...group, faceId: precision }).faceId).toBeUndefined()
  // a face that is none of the discipline: one of the two is wrong
  expect(withShots({ faceId: 'issf-50m-rifle' }, session, group, { ...all, faceId: 'issf-50m-rifle' })).toEqual({})
})

it('leaves what the user has set or cleared since the shots were confirmed', () => {
  const since: Group = { ...group, distance: si<'length'>(50), leftOpen: ['cartridgeId'] }
  const next = withConfirmed(since, { faceId: precision, cartridgeId: '9-mm-luger', distance: si<'length'>(25) })
  expect(next).toEqual({ ...since, faceId: precision })
})
