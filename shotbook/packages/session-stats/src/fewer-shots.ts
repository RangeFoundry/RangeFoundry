/** Whether a target has a shot or two fewer than the others of its session, as one with a lost hole has. */
import type { Session, ShotbookFile } from '@rangefoundry/session-model'
import { type ScoringRecords, statsOf } from './scoring.ts'
import { distanceFor, type StageResult, sessionResults } from './session-results.ts'
import { countedShots } from './stats.ts'

/** The shots of a target, with its misses and those the user left out, and those that count of each other one. */
export interface FewerShots {
  here: number
  others: number
}

/** More than so many are no lost holes, but a shorter series. */
const mostLost = 2

/** Whether `lost` more shots fit the programme. Without one the user shoots as many as they like, and while others wait for their setup nobody knows how many there are. */
const hasRoom = ({ programme, shots, waiting }: StageResult, lost: number): boolean =>
  programme !== undefined && waiting === 0 && shots + lost <= programme

/**
 * How many shots the group `id` has, where each other one of its stage has a shot or two more; undefined without three
 * others, where they differ among themselves, without a discipline that says its number of shots, or where so many do
 * not fit its programme any more. Only groups with a
 * score are compared, on the same face and at the same distance. Needs the faces and the disciplines of `r`.
 */
export function fewerShots(
  file: ShotbookFile,
  session: Session,
  id: string,
  r: ScoringRecords,
): FewerShots | undefined {
  const { results } = sessionResults(file, session, r)
  const stages = results.filter((x) => x.stageOf === undefined).flatMap((x) => x.stages)
  const stage = stages.find((s) => s.groups.includes(id))
  const group = session.groups.find((g) => g.id === id)
  if (!stage || !group) return undefined
  const isBeside = (g: Session['groups'][number]) =>
    g.id !== id && stage.groups.includes(g.id) && distanceFor(g, session) === distanceFor(group, session)
  const counts = session.groups.filter(isBeside).map((g) => countedShots(statsOf(g, r)))
  const [others = 0] = counts
  if (counts.length < 3 || counts.some((n) => n !== others)) return undefined
  const stats = statsOf(group, r)
  // one that the user left out is not lost
  const here = countedShots(stats) + stats.excludedCount
  const lost = others - here
  return lost > 0 && lost <= mostLost && hasRoom(stage, lost) ? { here, others } : undefined
}
