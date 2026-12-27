/** The shots of a group in a table, and a sheet that adds one by its X and Y. */
import { ActionIcon, Button, Group, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { LineIcon, ringTexts, Sheet, ShotForm, ShotTable, useText } from '@rangefoundry/range-ui'
import { type Shot, shotFaceId, withMisses } from '@rangefoundry/session-model'
import { canScore, scoreOf } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { useBlocker } from '@tanstack/react-router'
import { type ReactElement, useRef, useState } from 'react'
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

/** The shots that missed the paper, below those on it: a row to take one back, and a button for one more where the target scores. */
function Misses({ group, edit }: Pick<TargetPanelProps, 'group' | 'edit'>): ReactElement {
  const t = useText()
  const { misses = 0 } = group
  const offers = canScore(group, useScoring())
  return (
    <>
      {misses > 0 && (
        <Group justify="space-between" wrap="nowrap" gap="xs" mt={4}>
          <Text fw={700}>{t('shots.misses', { n: misses })}</Text>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={t('shots.missBack')}
            onClick={() => {
              // its row goes with the last one
              if (misses === 1) focusTitle()
              edit((g) => withMisses(g, -1), {
                done: { text: t('shots.missTaken'), action: t('undo'), focus: focusTitle },
              })
            }}
          >
            <LineIcon path="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" size={20} />
          </ActionIcon>
        </Group>
      )}
      {offers && (
        <Button variant="subtle" px="xs" onClick={() => edit((g) => withMisses(g, 1), missed(misses + 1, t))}>
          {t('score.miss')}
        </Button>
      )}
    </>
  )
}

/** What is said once a group has `n` misses. */
const missed = (n: number, t: Translate) => ({
  done: { text: t('shots.misses', { n }), action: t('undo'), focus: focusTitle },
})

/** A row lights its shot up on the target. */
export function ShotList(
  props: Pick<
    TargetPanelProps,
    'group' | 'edit' | 'photo' | 'scores' | 'countsTenths' | 'selected' | 'onSelectShot'
  > & {
    /** The shot whose sheet is open; the target opens one too. */
    picking: ReturnType<typeof usePicked<Shot>>
  },
): ReactElement {
  const { group, photo, scores, countsTenths, edit, picking, selected, onSelectShot } = props
  const t = useText()
  const { display } = useSettings()
  const scoring = useScoring()
  const { faces, cartridges = [] } = scoring
  const scored = scoreOf(group, scoring)
  const bullet = findById(cartridges, group.cartridgeId ?? '')?.bulletDiameter
  return (
    <EntryList
      title={t('shots.title')}
      action={<AddShot onAdd={(shot) => edit((g) => ({ ...g, shots: [...g.shots, shot] }))} />}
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
          // 0 where the middle of the hole counts
          hole={(scored && !('issue' in scored) && scored.hole) || (bullet && bullet.value / 1000)}
          onEdit={(index) => picking.pick(index)}
          onFlyer={(index, flyer) =>
            edit((g) => ({ ...g, shots: g.shots.map((s, i) => (i === index ? withFlyer(s, flyer) : s)) }))
          }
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
        !group.misses && <Text c="dimmed">{t('shots.none')}</Text>
      )}
      <Misses group={group} edit={edit} />
    </EntryList>
  )
}

/** Counts the shot or, as a flyer, leaves it out. */
const withFlyer = ({ excluded: _, ...shot }: Shot, flyer: boolean): Shot => (flyer ? { ...shot, excluded: true } : shot)
