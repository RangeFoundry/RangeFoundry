/** Adding, changing, deleting and joining the disciplines the user entered. A change keeps the id, so the results of its sessions follow it. */
import type { Group, OwnDiscipline, Session, ShotbookFile } from './model.ts'
import { alsoScored } from './own-discipline.ts'
import { joinedOwn, withFreeFaceIds } from './own-face-edit.ts'
import { withOwnWeapons } from './own-weapon-edit.ts'
import { disciplinesIn } from './setup.ts'

/** `file` with `discipline`, in place of the one with its id. */
export function withOwnDiscipline(file: ShotbookFile, discipline: OwnDiscipline): ShotbookFile {
  const { disciplines = [] } = file
  const isKnown = disciplines.some((d) => d.id === discipline.id)
  return {
    ...file,
    disciplines: isKnown
      ? disciplines.map((d) => (d.id === discipline.id ? discipline : d))
      : [...disciplines, discipline],
  }
}

/** `file` that no longer offers the discipline `id`. */
export const withoutOwnDiscipline = (file: ShotbookFile, id: string): ShotbookFile => ({
  ...file,
  disciplines: (file.disciplines ?? []).map((d) => (d.id === id ? { ...d, retired: true } : d)),
})

/** The sessions of `file` with the discipline `id`, on themselves or on a group. */
export const sessionsIn = ({ sessions }: { sessions: readonly Session[] }, id: string): Session[] =>
  sessions.filter((s) => s.disciplineId === id || disciplinesIn(s).includes(id))

/** What a result depends on: all but the id, the names and whether it is offered. */
const programmeKey = ({ stages, tenths, best }: OwnDiscipline) =>
  JSON.stringify([
    stages.map((s) => [s.faceId, s.distance, s.shots, s.eventId, s.alsoScoredAs]),
    tenths ?? false,
    best ?? 0,
  ])

const sameProgramme = (a: OwnDiscipline, b: OwnDiscipline) => programmeKey(a) === programmeKey(b)

/** `next`, whose faces are free already, to be joined with `file`: a discipline whose id stands for another programme there gets an id of its own, with its sessions, as {@link withFreeFaceIds} does with a face. */
function withFreeDisciplineIds(
  next: ShotbookFile,
  { disciplines: here = [] }: Pick<ShotbookFile, 'disciplines'>,
  freeId: () => string,
): ShotbookFile {
  const { disciplines = [] } = next
  const used = new Set(disciplines.map((d) => d.id))
  const free = new Map<string, string>()
  const idOf = (id: string) => free.get(id) ?? id
  const moved = (d: OwnDiscipline): OwnDiscipline => ({
    ...d,
    id: idOf(d.id),
    stages: d.stages.map((s) => ({
      ...s,
      ...(s.alsoScoredAs !== undefined && { alsoScoredAs: idOf(s.alsoScoredAs) }),
    })),
  })
  // those that count for another one last: that one may get another id
  for (const own of disciplines.toSorted((a, b) => alsoScored([a]).length - alsoScored([b]).length)) {
    const now = moved(own)
    if (!here.some((d) => d.id === own.id && !sameProgramme(d, now))) continue
    // the one it got when the same file was opened before
    const copy = here.find((d) => !used.has(d.id) && d.name === own.name && sameProgramme(d, now))
    const id = copy?.id ?? freeId()
    used.add(id)
    free.set(own.id, id)
  }
  if (free.size === 0) return next
  const inOwn = <T extends Group | Session>(item: T): T =>
    item.disciplineId === undefined ? item : { ...item, disciplineId: idOf(item.disciplineId) }
  return {
    ...next,
    sessions: next.sessions.map((s) => ({ ...inOwn(s), groups: s.groups.map(inOwn) })),
    disciplines: disciplines.map(moved),
  }
}

/** `next`, to be joined with `file`: its faces and disciplines whose ids stand for something else there get ids of their own, so that all sessions keep their results. `freeId` makes one. */
export const withFreeIds = (
  next: ShotbookFile,
  file: Pick<ShotbookFile, 'faces' | 'disciplines'>,
  freeId: () => string,
): ShotbookFile => withFreeDisciplineIds(withFreeFaceIds(next, file, freeId), file, freeId)

/** `file` with the faces, the weapons, the ammunition and the disciplines of `other` it does not have, and without offering one that is retired there; the same file when that changes nothing. Of weapons and disciplines, one that both have stays as it is in `file`; ammunition gets the values it lacks. */
export function withOwn(
  file: ShotbookFile,
  other: Pick<ShotbookFile, 'faces' | 'weapons' | 'ammunition' | 'disciplines'>,
): ShotbookFile {
  const next = withOwnWeapons(file, other)
  const disciplines = joinedOwn(file.disciplines, other.disciplines)
  return disciplines ? { ...next, disciplines } : next
}
