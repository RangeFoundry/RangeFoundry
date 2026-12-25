/** The shots of a group in a table, and a sheet that adds one by its X and Y. */
import { Button, Text } from '@mantine/core'
import { ringTexts, Sheet, ShotForm, ShotTable, useText } from '@rangefoundry/range-ui'
import { type Shot, shotFaceId } from '@rangefoundry/session-model'
import { useBlocker } from '@tanstack/react-router'
import { type ReactElement, useRef, useState } from 'react'
import { useTargetFaces } from './catalog.ts'
import { EntryList, type usePicked } from './EntryList.tsx'
import { focusTitle } from './focus-title.ts'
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

/** A row lights its shot up on the target. */
export function ShotList(
  props: Pick<TargetPanelProps, 'group' | 'edit' | 'scores' | 'countsTenths' | 'selected' | 'onSelectShot'> & {
    /** The shot whose sheet is open; the target opens one too. */
    picking: ReturnType<typeof usePicked<Shot>>
  },
): ReactElement {
  const { group, scores, countsTenths, edit, picking, selected, onSelectShot } = props
  const t = useText()
  const { display } = useSettings()
  const faces = useTargetFaces()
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
        <Text c="dimmed">{t('shots.none')}</Text>
      )}
    </EntryList>
  )
}

/** Counts the shot or, as a flyer, leaves it out. */
const withFlyer = ({ excluded: _, ...shot }: Shot, flyer: boolean): Shot => (flyer ? { ...shot, excluded: true } : shot)
