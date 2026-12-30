/** Undo and Redo on the shot entry screen: take back the last change of any kind to the session and its groups, and bring it again. */
import type { MarkEdit, Marking } from '@rangefoundry/photo-marks'
import { type History, useText } from '@rangefoundry/range-ui'
import { sameSession } from '@rangefoundry/session-file'
import {
  changeOf,
  type GroupChange,
  idsUsed,
  noHistory,
  type OwnAmmunition,
  type OwnWeapon,
  recorded,
  redone,
  type Session,
  type ShotbookFile,
  type StepHistory,
  type Stepped,
  undone,
  withNextSetup,
  withOwnAmmunition,
  withOwnWeapon,
  withoutOwnAmmunition,
  withoutOwnWeapon,
  withSession,
  withSetup,
} from '@rangefoundry/session-model'
import type { TextKey, Translate } from '@rangefoundry/shotbook-texts'
import { type Dispatch, useState } from 'react'
import { type Book, type Done, useBook } from './book.tsx'

export interface ChangeKind {
  done?: Done
  /** The text field being typed in, or the shot moved by the arrows: its letters or steps are undone together. */
  field?: string
  /** Takes back the part of the change that is in no session, as the photo of a group; a second call brings it again. */
  flip?: () => void
  /** The weapon or the ammunition the user has made for this change: it goes with its Undo, and comes back with Redo. */
  made?: OwnWeapon | OwnAmmunition | undefined
}

export type Change<T> = (edit: (item: T) => T, kind?: ChangeKind) => void

/** What was just done; without an action there is nothing to take back. */
type Notice = Done | { text: string; action?: undefined }

export interface Undo extends History {
  /** What was just done, until the next action: the page does not move by itself. */
  notice: Notice | undefined
}

/** The other side of a change to a session, for the screen of the group it was made on. */
interface Step {
  /** The same session when the change was to none. It has the group: making one is no step, so that Undo never deletes it. */
  session: Session
  groupId: string
  flip?: (() => void) | undefined
  made?: ChangeKind['made']
  /** When the change was made, ms. */
  at: number
}

/** The steps before and after each session, by the session itself: a change made elsewhere makes one without any, so Undo never takes one back. */
const histories = new WeakMap<Session, StepHistory<Step>>()

const historyOf = (session: Session): StepHistory<Step> => histories.get(session) ?? noHistory

/** Notes `step` as what comes before `after`. */
function note(after: Session, step: Step, run?: string): void {
  const before = historyOf(step.session)
  const history = recorded(before, step, run)
  // a session past the limit would keep all those before it in memory
  const [oldest] = before.past
  if (oldest && oldest !== history.past[0]) histories.delete(oldest.session)
  histories.set(after, history)
}

/** `file` with the session of `step` in place of `id`. A weapon or ammunition made for that step goes once it is undone, unless something else uses it or the user has changed it since, and is there again once it is redone. */
function withStep(file: ShotbookFile, id: string, { session, made }: Step, way: 'undo' | 'redo'): ShotbookFile {
  const next = withSession(file, id, () => session)
  if (!made) return next
  const isAmmunition = 'kind' in made
  const now = (isAmmunition ? next.ammunition : next.weapons)?.find((o) => o.id === made.id)
  if (!now) return next
  if (way === 'redo') {
    if (!now.retired) return next
    return isAmmunition ? withOwnAmmunition(next, made) : withOwnWeapon(next, made)
  }
  if (now !== made || idsUsed(next, isAmmunition ? 'ammunitionId' : 'weaponId').has(made.id)) return next
  return isAmmunition ? withoutOwnAmmunition(next, made.id) : withoutOwnWeapon(next, made.id)
}

/** The step of group `groupId`, if that is where it was made. */
const stepOf = (step: Step | undefined, groupId: string): Step | undefined =>
  step?.groupId === groupId ? step : undefined

const changeTexts = {
  addShot: 'undo.addShot',
  moveShot: 'undo.moveShot',
  deleteShot: 'undo.deleteShot',
  flyer: 'shots.flyer',
  shots: 'shots.title',
  velocities: 'velocities.title',
  cartridgeId: 'setup.cartridge',
  weaponId: 'setup.weapon',
  ammunitionId: 'setup.ammunition',
  lot: 'ammunition.lot',
  position: 'setup.position',
  rest: 'setup.position',
  loadChange: 'ammunition.inGroup',
  faceId: 'setup.face',
  suggestedFaceId: 'setup.face',
  distance: 'setup.distance',
  disciplineId: 'setup.discipline',
  setup: 'setup.label',
  aim: 'target.aim',
  name: 'group.name',
  step: undefined,
  misses: 'undo.miss',
} as const satisfies Record<GroupChange, TextKey | undefined>

/** The words for what the session itself says. */
const sessionTexts = [
  ['session.notes', (s) => s.notes],
  ['session.rename', (s) => s.name],
  ['session.date', (s) => s.date],
  ['session.place', (s) => s.place],
  ['session.temperature', (s) => s.conditions?.temperature],
  ['session.light', (s) => s.conditions?.light],
  ['session.wind', (s) => s.conditions?.wind],
] as const satisfies readonly [TextKey, (s: Session) => unknown][]

/** What `step` changed in its group or its session, in words, from or to `other`; only a photo has a `flip`, with or without its shots. */
function changeText({ session, groupId, flip }: Omit<Step, 'at'>, other: Session, t: Translate): string | undefined {
  if (session.id !== other.id) return t('setup.session')
  if (flip) return t('entry.photo')
  const [ofSession] = sessionTexts.find(([, of]) => of(session) !== of(other)) ?? []
  if (ofSession) return t(ofSession)
  const [from, to] = [session, other].map((s) => s.groups.find((g) => g.id === groupId))
  const what = from && to && changeOf(from, to)
  const key = what && changeTexts[what]
  return key && t(key)
}

/** The marks on an open photo, whose steps share Undo and Redo with those of the group. */
export interface MarkSteps extends Pick<Marking, 'past' | 'future'> {
  edit: Dispatch<Extract<MarkEdit, { do: 'undo' | 'redo' | 'moved-on' }>>
}

/** The last step on both sides, and the next one to bring again: Undo goes back from the last one made, Redo forth from the first one taken back. */
function sidesOf(marks: MarkSteps | undefined, last: Step | undefined, next: Step | undefined) {
  const [lastMark, nextMark] = [marks?.past.at(-1)?.at, marks?.future[0]?.at]
  return {
    marksFirst: lastMark !== undefined && (!last || lastMark > last.at),
    marksNext: nextMark !== undefined && (!next || nextMark < next.at),
  }
}

/** What the screen of a group may add to its Undo. */
interface UndoWith {
  marks?: MarkSteps | undefined
  /** Changes the session where it is in no file yet. */
  update?: Book['update'] | undefined
  /** The session keeps the distance it has: another one is that of the group alone. */
  keepsDistance?: boolean
}

/** {@link withNextSetup}, where the session may keep its distance. */
function withOffer(before: Session, given: Session, keepsDistance = false): Session {
  const after = withNextSetup(before, given)
  const { distance } = before
  return keepsDistance && distance !== undefined ? withSetup(after, { distance }) : after
}

interface UndoOfGroup extends Undo {
  change: Change<Session>
  /** Says what needs no Undo of its own; undefined takes back what is said. */
  say: (notice: Notice | undefined) => void
  /** Takes back the change that {@link Undo.notice} tells of, whatever was marked since. */
  undoNotice: () => void
  /** The marks took a step, or a photo opened: nothing here is to be brought again, until {@link cameBack} or the next step. */
  movedOn: () => void
  /** The photo was left as if it never was. */
  cameBack: () => void
  /** Notes that the group goes to the session `to`, which `flip` does. */
  moved: (to: Session, flip: () => void) => void
  /** Notes what was done to something in no session, and its `flip`. */
  changedOutside: (done: Done, flip: () => void) => void
}

/** The step to bring again, which a photo open over it hides: left without its shots, nothing has changed. */
function useWayForth(session: Session, groupId: string) {
  const [closed, setClosed] = useState<StepHistory<Step>>()
  const history = historyOf(session)
  return {
    next: history === closed ? undefined : stepOf(history.future[0], groupId),
    movedOn: () => {
      const now = { ...historyOf(session), run: undefined }
      histories.set(session, now)
      setClosed(now)
    },
    cameBack: () => setClosed(undefined),
  }
}

/** Changes `session` from the screen of group `groupId`, keeping what it was before and after each change, also while that screen is closed. */
export function useUndo(
  session: Session,
  groupId: string,
  { marks, update: into, keepsDistance }: UndoWith = {},
): UndoOfGroup {
  const t = useText()
  const book = useBook()
  const update = into ?? book.update
  const history = historyOf(session)
  const last = stepOf(history.past.at(-1), groupId)
  const [notice, setNotice] = useState<Notice>()
  const [said, setSaid] = useState<History['said']>()
  const { next, ...wayForth } = useWayForth(session, groupId)
  const { marksFirst, marksNext } = sidesOf(marks, last, next)
  const say = (way: 'undo' | 'redo') => {
    setNotice(undefined)
    setSaid((s) => ({ way, n: (s?.n ?? 0) + 1 }))
  }
  const goMarks = (way: 'undo' | 'redo') => {
    marks?.edit({ do: way })
    say(way)
  }
  const go = (way: 'undo' | 'redo', stepped: Stepped<Step> | undefined) => {
    if (!stepped) return
    const to = stepped.to.session
    stepped.to.flip?.()
    histories.set(to, stepped.history)
    say(way)
    if (to !== session) update((f) => withStep(f, session.id, stepped.to, way))
  }
  const undoGroup = () => {
    if (last) go('undo', undone(history, { ...last, session }))
  }
  return {
    change: (given, { done, field, flip, made } = {}) => {
      const edit = (s: Session) => withOffer(s, given(s), keepsDistance)
      // where nothing changed, its Undo would take back the change before
      const isStep = flip !== undefined || !sameSession(session, edit(session))
      setNotice(isStep ? done : undefined)
      if (isStep) marks?.edit({ do: 'moved-on' })
      update((f) =>
        withSession(f, session.id, (before) => {
          const after = edit(before)
          // a new object may say the same, such as the distance the group already has; not where a photo changed with it
          if (after === before || (!flip && sameSession(before, after))) return before
          const run = field && `${groupId} ${field}`
          const { past, run: lastRun } = historyOf(before)
          const start = run !== undefined && run === lastRun ? past.at(-1)?.session : undefined
          // typed and taken out again: no step is left
          if (start && sameSession(start, after)) return start
          note(after, { session: before, groupId, flip, made, at: Date.now() }, run)
          return after
        }),
      )
    },
    moved: (to, flip) => {
      note(to, { session, groupId, flip, at: Date.now() })
      marks?.edit({ do: 'moved-on' })
    },
    changedOutside: (done, flip) => {
      note(session, { session, groupId, flip, at: Date.now() })
      marks?.edit({ do: 'moved-on' })
      setNotice(done)
    },
    say: setNotice,
    ...wayForth,
    undo: () => {
      if (marksFirst) goMarks('undo')
      else undoGroup()
    },
    undoNotice: undoGroup,
    canUndo: marksFirst || last !== undefined,
    undoes: marksFirst ? t('undo.marks') : last && changeText(last, session, t),
    redo: () => {
      if (marksNext) goMarks('redo')
      else if (next) go('redo', redone(history, { ...next, session }))
    },
    canRedo: marksNext || next !== undefined,
    redoes: marksNext ? t('undo.marks') : next && changeText({ ...next, session }, next.session, t),
    said,
    notice,
  }
}
