/** The lots of an own load on its page: each time it was loaded, and the sheet for one of them. */
import { Anchor, Button, Group, Stack, Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { RecordRows, Sheet, unbroken, useText } from '@rangefoundry/range-ui'
import { type Batch, newestBatches, type OwnAmmunition, withBatch, withoutBatch } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition, enFace } from '@rangefoundry/shotbook-texts'
import { type FormEvent, type ReactElement, useRef, useState } from 'react'
import { BatchFields, casesText, partsOf, useBatchValues } from './BatchFields.tsx'
import { useBook } from './book.tsx'
import { useSettings } from './settings.tsx'
import { Confirm } from './ui.tsx'

addEnglish(enAmmunition)
addEnglish(enFace)

function BatchForm(props: {
  ammunition: OwnAmmunition
  batch: Batch | undefined
  onTyped: () => void
  onSave: (batch: Batch) => void
  onDelete: () => void
}): ReactElement {
  const { ammunition, batch, onTyped, onSave, onDelete } = props
  const t = useText()
  const values = useBatchValues(ammunition, batch)
  const [tried, setTried] = useState(false)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!values.wrong) return onSave(values.kept())
    setTried(true)
    // one that was folded away is there with the next picture
    setTimeout(() => values.wrong?.current?.focus())
  }
  return (
    <form noValidate onSubmit={save} onInput={onTyped}>
      <Stack gap="sm">
        <BatchFields of={values} parts={partsOf(ammunition)} isTried={tried} folds />
        <Group className="sheet-foot" grow>
          {batch && (
            <Button className="words-wrap" variant="default" color="red" onClick={onDelete}>
              {t('delete')}
            </Button>
          )}
          <Button className="words-wrap" type="submit">
            {t('batch.save')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

/** The sheet for a new lot, or to change `batch`. Deleting one takes only what is known of it: its groups keep its name. */
function BatchSheet(props: {
  opened: boolean
  onClose: () => void
  ammunition: OwnAmmunition
  batch: Batch | undefined
  onClosed: () => void
}): ReactElement {
  const { opened, onClose, ammunition, batch, onClosed } = props
  const t = useText()
  const { update } = useBook()
  const [typed, setTyped] = useState(false)
  const [asking, setAsking] = useState<'discard' | 'delete'>()
  const close = () => {
    setTyped(false)
    setAsking(undefined)
    onClose()
  }
  const done = (text: string) => ({ text, action: t('undo'), focus: () => undefined })
  return (
    <>
      <Sheet
        title={batch?.lot ?? t('batch.add')}
        opened={opened}
        onClose={() => (typed ? setAsking('discard') : close())}
        onExitTransitionEnd={onClosed}
        closeOnEscape={!asking}
        // one tap beside it is soon done, and no wish to stop
        closeOnClickOutside={false}
      >
        <BatchForm
          // a new form for each lot
          key={batch?.lot}
          ammunition={ammunition}
          batch={batch}
          onTyped={() => setTyped(true)}
          onSave={(next) => {
            update((f) => withBatch(f, ammunition.id, next, batch?.lot), done(t('batch.saved')))
            close()
          }}
          onDelete={() => setAsking('delete')}
        />
      </Sheet>
      <Confirm
        opened={asking !== undefined}
        title={asking === 'delete' ? t('batch.delete.title') : t('face.discard.title')}
        text={asking === 'delete' ? t('batch.delete') : t('batch.discard')}
        action={asking === 'delete' ? t('delete') : t('velocities.discard.action')}
        onConfirm={() => {
          if (asking === 'delete' && batch)
            update((f) => withoutBatch(f, ammunition.id, batch.lot), done(t('batch.deleted')))
          close()
        }}
        onClose={() => setAsking(undefined)}
      />
    </>
  )
}

/** The lots of `ammunition`, the newest first, each opened by a tap, and the way to a new one. */
export function Batches({ ammunition }: { ammunition: OwnAmmunition }): ReactElement {
  const t = useText()
  const { language } = useSettings().display
  const [open, setOpen] = useState(false)
  const [batch, setBatch] = useState<Batch>()
  const add = useRef<HTMLButtonElement>(null)
  const show = (next?: Batch) => {
    setBatch(next)
    setOpen(true)
  }
  const factsOf = (b: Batch) =>
    [
      b.loadedOn && dayText(b.loadedOn, language),
      b.loaded !== undefined && t('batch.loaded.n', { n: b.loaded }),
      ...([b.powderLot, b.bulletLot, b.primerLot] as const).map(
        (lot, i) =>
          lot &&
          `${t((['ammunition.powder', 'ammunition.bullet', 'ammunition.primer'] as const)[i] ?? 'ammunition.lot')} ${lot}`,
      ),
      casesText(b, t),
    ]
      .filter((x) => typeof x === 'string' && x !== '')
      .map((x) => unbroken(String(x)))
      .join(' · ')
  const batches = newestBatches(ammunition)
  return (
    <>
      {ammunition.lot && (
        <Text mb="xs">
          <b>{ammunition.lot}</b>
          <Text component="span" display="block" size="sm" c="dimmed">
            {t('batch.old')}
          </Text>
        </Text>
      )}
      {batches.length > 0 && (
        <RecordRows
          label={t('batch.all')}
          rows={batches.map((b) => ({
            id: b.lot,
            name: (
              <Anchor component="button" type="button" display="block" w="100%" ta="start" onClick={() => show(b)}>
                {b.lot}
                <Text component="span" display="block" size="sm" c="dimmed">
                  {factsOf(b)}
                </Text>
              </Anchor>
            ),
          }))}
        />
      )}
      {!ammunition.retired && (
        <Button ref={add} className="words-wrap" variant="default" mt="sm" onClick={() => show()}>
          {t('batch.add')}
        </Button>
      )}
      <BatchSheet
        opened={open}
        onClose={() => setOpen(false)}
        ammunition={ammunition}
        batch={batch}
        onClosed={() => {
          // the row of a lot that was renamed or deleted is gone, and the focus with it
          const { activeElement } = document
          if (activeElement === document.body || activeElement?.closest('[role="dialog"]')) add.current?.focus()
        }}
      />
    </>
  )
}
