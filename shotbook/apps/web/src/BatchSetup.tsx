/** The one question for several photos chosen together: the discipline, the cartridge, the weapon, the ammunition and the distance of them all. */
import { Button, Group, SimpleGrid, Stack, Text } from '@mantine/core'
import { Sheet, useText, ValueButton } from '@rangefoundry/range-ui'
import {
  offered,
  partOf,
  placeKeys,
  placeOf,
  type Session,
  type Setup,
  type SetupKey,
  withNextSetup,
  withSetup,
  withSetupAt,
} from '@rangefoundry/session-model'
import { addEnglish, enBatch } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { focusTitle } from './focus-title.ts'
import { SessionDiscipline } from './SessionDiscipline.tsx'
import { SessionDistance, SetupBar } from './SetupBar.tsx'
import { useSetupText } from './setup-text.ts'
import type { Suggested } from './suggestions.ts'
import type { Change } from './undo.tsx'
import { batchNow, groupOf, setBatch, setUnsaved, unsavedNow, useBatch } from './unsaved.ts'

addEnglish(enBatch)

/** What the user says once; the face is the one each photo shows. */
const keys = [
  'disciplineId',
  'cartridgeId',
  'weaponId',
  'ammunitionId',
  'distance',
] as const satisfies readonly SetupKey[]

/** Sets `said` for all photos not saved yet: on the open one now, on the others when they open. No step of Undo, which would take it back on one alone. */
function sayForAll(said: Setup): void {
  const [batch, own] = [batchNow(), unsavedNow()]
  if (!batch || !own) return
  setBatch({ ...batch, setup: said })
  const { session, groupId } = own
  // another lot alone is none of other ammunition set on the open photo
  const isOtherLot = said.lot !== batch.setup.lot && groupOf(own)?.ammunitionId === said.ammunitionId
  const changed = keys.filter((key) => said[key] !== batch.setup[key] || (key === 'ammunitionId' && isOtherLot))
  const isOtherPlace = placeKeys.some((key) => said[key] !== batch.setup[key])
  const values = { ...partOf(said, changed), ...(isOtherPlace && placeOf(said)) }
  setUnsaved({ ...own, session: withNextSetup(session, withSetupAt(session, groupId, values)) })
}

/** What holds for all photos in one row; its sheet opens by itself once. `suggested` is what the open photo and the sessions say. */
export function BatchSetup({ session, suggested, from }: { session: Session } & Suggested): ReactElement | null {
  const t = useText()
  const textOf = useSetupText()
  const batch = useBatch()
  const [open, setOpen] = useState(batch?.isAsked === false)
  if (!batch) return null
  const { setup } = batch
  // as a session without targets has it
  const all: Session = { id: session.id, date: session.date, groups: [], ...setup }
  const change: Change<Session> = (edit) => {
    const said = edit(all)
    sayForAll(withSetup({}, { ...partOf(said, keys), ...placeOf(said) }))
  }
  // it holds for the whole session: with other targets in it, that is where it is changed
  const hasDiscipline = session.groups.length === 1
  const isAsked = (key: SetupKey) => setup[key] === undefined && (hasDiscipline || key !== 'disciplineId')
  const leftOpen = ['faceId' as const, ...keys.filter((key) => !isAsked(key))]
  const parts = { session: all, suggested: offered(suggested, { leftOpen }), from, change }
  const close = () => {
    setOpen(false)
    // it opened by itself: there is nowhere to go back to, and the photo stays in view
    if (!batch.isAsked) focusTitle()
    setBatch({ ...batch, isAsked: true })
  }
  return (
    <>
      <ValueButton label={t('photo.batch.all')} value={textOf(setup) || undefined} onClick={() => setOpen(true)} />
      <Sheet title={t('photo.batch.all')} opened={open} onClose={close}>
        <Stack gap="sm">
          <Text size="sm">{t('photo.batch.all.text')}</Text>
          <SimpleGrid cols={1} spacing={4}>
            {hasDiscipline && <SessionDiscipline {...parts} noTests />}
            <SessionDistance {...parts} />
            <SetupBar {...parts} />
          </SimpleGrid>
          <Group className="sheet-foot" grow>
            <Button onClick={close}>{t('done')}</Button>
          </Group>
        </Stack>
      </Sheet>
    </>
  )
}
