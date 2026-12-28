/** The shots of a group in a table, and a sheet that adds one by its X and Y. */
import { ActionIcon, Button, Group, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { LineIcon, ringTexts, Sheet, ShotForm, ShotTable, useText } from '@rangefoundry/range-ui'
import { type Session, type Shot, type Group as ShotGroup, shotFaceId, withMisses } from '@rangefoundry/session-model'
import { canScore, scoreOf, sessionResults } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { useBlocker } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import { EntryList, type usePicked } from './EntryList.tsx'
import { focusTitle } from './focus-title.ts'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { faceOf, type TargetPanelProps } from './TargetPanel.tsx'
import { Confirm } from './ui.tsx'

/** Closing the sheet adds a shot that is complete, and asks before it drops a half one. */
function AddShot({ onAdd }: { onAdd: (shot: Shot) => void }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const draft = useRef<{ shot: Shot | undefined; ready: boolean }>({ shot: undefined, ready: true })
  const close = () => {
    if (!open) return
    const { shot, ready } = draft.current
    if (!ready) return setAsking(true)
    if (shot) onAdd(shot)
    setOpen(false)
  }
  // only for closing the tab: the sheet handles Back
  useBlocker({
    disabled: !open,
    shouldBlockFn: () => false,
    enableBeforeUnload: () => !draft.current.ready || draft.current.shot !== undefined,
  })
  return (
    <>
      <Button variant="subtle" px="xs" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t('shot.addByXY')}
      </Button>
      <Sheet title={t('shot.addByXY')} opened={open} onClose={close} closeOnEscape={!asking}>
        <ShotForm
          display={display}
          onAdd={onAdd}
          onDraft={(shot, ready) => {
            draft.current = { shot, ready }
          }}
        />
      </Sheet>
      <Confirm
        opened={asking}
        title={t('entry.discardShot.title')}
        text={t('entry.discardShot')}
        action={t('entry.discardShot.action')}
        onConfirm={() => setOpen(false)}
        onClose={() => setAsking(false)}
      />
    </>
  )
}

/** Whether the shots its discipline asks for are all there, or more. Without a discipline nobody knows. */
function useIsFull({ session, group }: Pick<ShotListProps, 'session' | 'group'>): boolean {
  const { file } = useBook()
  const records = useScoring()
  const stages = sessionResults(file, session, records).results.flatMap((r) => r.stages)
  return stages.some((s) => s.groups.includes(group.id) && (s.state === 'complete' || s.state === 'tooMany'))
}

/** How many shots missed the paper, with a button for one less and one more; null where there is none and none can be meant. */
function useMisses({ session, group, edit }: Pick<ShotListProps, 'session' | 'group' | 'edit'>): ReactElement | null {
  const t = useText()
  const { misses = 0 } = group
  const offers = canScore(group, useScoring())
  const isFull = useIsFull({ session, group })
  if (misses === 0 && (!offers || isFull)) return null
  const label = t('shots.missed')
  return (
    <Group justify="space-between" wrap="nowrap" gap="xs">
      <Text fw={700}>{label}</Text>
      <Group wrap="nowrap" gap={4}>
        <ActionIcon
          variant="default"
          aria-label={t('shots.missBack')}
          disabled={misses === 0}
          onClick={() => {
            // the button goes off with the last one, or with its row
            if (misses === 1) focusTitle()
            edit((g) => withMisses(g, -1), {
              done: { text: t('shots.missTaken'), action: t('undo'), focus: focusTitle },
            })
          }}
        >
          <LineIcon path="M5 12h14" size={20} />
        </ActionIcon>
        <Text miw="2ch" ta="center" fw={700}>
          {misses}
        </Text>
        <ActionIcon
          variant="default"
          aria-label={t('step.more', { what: label })}
          disabled={!offers}
          onClick={() => edit((g) => withMisses(g, 1), missed(misses + 1, t))}
        >
          <LineIcon path="M5 12h14M12 5v14" size={20} />
        </ActionIcon>
      </Group>
    </Group>
  )
}

/** What is said once a group has `n` misses. */
const missed = (n: number, t: Translate) => ({
  done: { text: t('shots.misses', { n }), action: t('undo'), focus: focusTitle },
})

interface ShotListProps
  extends Pick<TargetPanelProps, 'group' | 'edit' | 'photo' | 'scores' | 'countsTenths' | 'selected' | 'onSelectShot'> {
  session: Session
  /** The shot whose sheet is open; the target opens one too. */
  picking: ReturnType<typeof usePicked<Shot>>
  /** The way to change the holes, where it stands here. */
  change: ReactNode
}

/** The diameter of the holes of `group` that do not say their own, m; undefined where nobody knows. */
export function useHole(group: ShotGroup): number | undefined {
  const scoring = useScoring()
  const scored = scoreOf(group, scoring)
  const bullet = findById(scoring.cartridges ?? [], group.cartridgeId ?? '')?.bulletDiameter
  // 0 where the middle of the hole counts
  return (scored && !('issue' in scored) && scored.hole) || (bullet && bullet.value / 1000)
}

/** A row lights its shot up on the target. */
export function ShotList(props: ShotListProps): ReactElement {
  const { group, photo, scores, countsTenths, edit, picking, selected, onSelectShot } = props
  const t = useText()
  const { display } = useSettings()
  const { faces } = useScoring()
  const misses = useMisses(props)
  const hole = useHole(group)
  return (
    <EntryList
      title={t('shots.title')}
      action={
        <Group gap={4}>
          {/* it goes once pressed: a second click must not hit the button beside it */}
          {props.change}
          <AddShot onAdd={(shot) => edit((g) => ({ ...g, shots: [...g.shots, shot] }))} />
        </Group>
      }
      kind="shot"
      sayMore={(index) => {
        const score = scores?.[index]
        return score && ringTexts(score, countsTenths, display).counted
      }}
      list={group.shots}
      onChange={(shots, kind) => edit((g) => ({ ...g, shots }), kind)}
      picking={picking}
    >
      {group.shots.length > 0 ? (
        <ShotTable
          shots={group.shots}
          display={display}
          face={faceOf(shotFaceId(group), faces)}
          scores={scores}
          countsTenths={countsTenths}
          photo={photo}
          hole={hole}
          onEdit={(index) => picking.pick(index)}
          onFlyer={(index, flyer) =>
            edit((g) => ({ ...g, shots: g.shots.map((s, i) => (i === index ? withFlyer(s, flyer) : s)) }))
          }
          last={misses}
          selected={selected}
          onSelect={(index) => onSelectShot(index === selected ? undefined : index)}
          onDelete={(index) => {
            // the focus stays on the row that moves up, if there is one
            if (index === group.shots.length - 1) focusTitle()
            edit((g) => ({ ...g, shots: g.shots.toSpliced(index, 1) }), {
              done: { text: t('shot.deleted', { n: index + 1 }), action: t('undo.delete'), focus: focusTitle },
            })
          }}
        />
      ) : (
        <>
          {!group.misses && <Text c="dimmed">{t('shots.none')}</Text>}
          {misses}
        </>
      )}
    </EntryList>
  )
}

/** Counts the shot or, as a flyer, leaves it out. */
const withFlyer = ({ excluded: _, ...shot }: Shot, flyer: boolean): Shot => (flyer ? { ...shot, excluded: true } : shot)
