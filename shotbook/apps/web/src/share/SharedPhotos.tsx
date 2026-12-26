/** The photos shared from this device, with Delete, and the privacy note. */
import { Alert, Button, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core'
import type { Problem, SharedPhoto, Sharing } from '@rangefoundry/photo-sharing'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, useEffect, useState, useSyncExternalStore } from 'react'
import { owner, withOwner } from '../owner.ts'
import { useSettings } from '../settings.tsx'
import { Confirm, withBold } from '../ui.tsx'
import type { ConsentKey } from './consent.ts'
import { withContact } from './contact.tsx'
import { problemText } from './ShareSheet.tsx'

const logged = (work: Promise<void>) => {
  work.catch((e: unknown) => console.error(e))
}

/** What became of the photo, where it was not simply sent. */
function stateText({ state, open }: SharedPhoto, { connected, offers }: Sharing) {
  if (state === 'waiting' && open === 0) return 'share.state.waiting'
  // the note on the whole list tells that nothing can be done here
  if (!connected || state === 'sent') return null
  if (state === 'waiting') return offers ? 'share.state.unknown' : 'share.state.unknown.off'
  return `share.state.${state}` as const
}

/** The button that removes a photo at once; one never sent needs no server for it. */
function removeText({ state, open }: SharedPhoto, connected: boolean) {
  if (state === 'waiting') return connected || open === 0 ? 'share.remove' : null
  return connected && state !== 'sent' ? 'share.again' : null
}

function Row(props: { photo: SharedPhoto; busy: boolean; sharing: Sharing; onDelete: () => void }): ReactElement {
  const { photo, busy, sharing } = props
  const t = useText()
  const { display } = useSettings()
  const [problem, setProblem] = useState<Problem>()
  const day = new Date(photo.at).toLocaleDateString(display.language, { dateStyle: 'long' })
  const name = `${day}, ${t('count.shots', { n: photo.shots })}`
  const { state } = photo
  const { connected, offers } = sharing
  const text = stateText(photo, sharing)
  const again = removeText(photo, connected)
  const named = (key: 'share.send' | 'share.remove' | 'share.again' | 'delete') => ({
    disabled: busy,
    'aria-label': `${t(key)}: ${name}`,
  })
  return (
    <Paper component="li" withBorder p="xs">
      <Text>{name}</Text>
      <Text size="sm" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
        {t('share.id', { id: photo.id })}
      </Text>
      <Text size="sm">
        {photo.name === undefined ? t('share.noName') : t('share.submittedBy', { name: photo.name })}
      </Text>
      <Text size="sm">{t(photo.isPublic ? 'share.public' : 'share.notPublic')}</Text>
      <div aria-live="polite">
        {text && <Text size="sm">{withContact(t.message({ key: text, values: withOwner }))}</Text>}
        {problem && state === 'waiting' && !busy && (
          <Alert color="orange" variant="outline" p="xs">
            {t.message({ key: problemText[problem], values: withOwner })}
          </Alert>
        )}
      </div>
      <Group gap="xs" mt="xs">
        {offers && state === 'waiting' && (
          <Button {...named('share.send')} onClick={() => void sharing.send(photo.id).then(setProblem)}>
            {t('share.send')}
          </Button>
        )}
        {again && (
          <Button {...named(again)} variant="default" onClick={() => logged(sharing.remove(photo.id))}>
            {t(again)}
          </Button>
        )}
        {connected && state === 'sent' && (
          <Button {...named('delete')} variant="default" onClick={props.onDelete}>
            {t('delete')}
          </Button>
        )}
        {busy && <Loader size="sm" aria-label={t('loading')} />}
      </Group>
    </Paper>
  )
}

/** Why photos cannot be sent, or not even deleted. */
function Limits({ connected }: { connected: boolean }): ReactElement {
  const t = useText()
  return (
    <Alert color="orange" variant="outline" p="xs" mb="sm">
      {t(connected ? 'share.off' : 'share.noDelete')}
      {!connected && owner !== undefined && <> {withContact(t('share.noDelete.write', withOwner))}</>}
    </Alert>
  )
}

/** The privacy note on shared photos, also a part of the privacy policy. */
export function SharingPrivacy({ size }: { size: 'sm' | 'md' }): ReactElement {
  const t = useText()
  // only texts that are kept by version
  const say = (key: ConsentKey) => t.message({ key, values: withOwner })
  return (
    <>
      {owner !== undefined && <Text size={size}>{withContact(say('share.responsible'))}</Text>}
      {(['share.privacy', 'share.check', 'share.privacy.kept'] as const).map((key) => (
        <Text key={key} size={size}>
          {withBold(say(key))}
        </Text>
      ))}
    </>
  )
}

export function SharedPhotos({ sharing }: { sharing: Sharing }): ReactElement | null {
  const t = useText()
  const { photos, busy } = useSyncExternalStore(sharing.subscribe, sharing.now)
  const [asked, setAsked] = useState<string>()
  // reads the list too
  useEffect(() => logged(sharing.retryDeletes()), [sharing])
  // only texts that are kept by version
  const say = (key: ConsentKey) => t.message({ key, values: withOwner })
  const { connected, offers } = sharing
  if (!connected && !photos?.length) return null
  return (
    <Paper withBorder p="sm" mb="md">
      <Title order={2} size="h4" mb="xs">
        {t('share.list')}
      </Title>
      {!offers && <Limits connected={connected} />}
      {photos?.length === 0 && <Text mb="sm">{t('share.none')}</Text>}
      {photos && photos.length > 0 && (
        <Stack component="ul" gap="xs" p={0} m={0} mb="sm" style={{ listStyle: 'none' }}>
          {photos.map((photo) => (
            <Row
              key={photo.id}
              photo={photo}
              busy={busy.has(photo.id)}
              sharing={sharing}
              onDelete={() => setAsked(photo.id)}
            />
          ))}
        </Stack>
      )}
      {offers && photos && photos.length > 0 && (
        <Text size="sm" mb="sm">
          {say('share.change')}
        </Text>
      )}
      <Stack gap="xs">
        <SharingPrivacy size="sm" />
      </Stack>
      <Confirm
        opened={asked !== undefined}
        title={say('share.delete.title')}
        text={say('share.delete.text')}
        action={t('delete')}
        onConfirm={() => asked !== undefined && logged(sharing.remove(asked))}
        onClose={() => setAsked(undefined)}
      />
    </Paper>
  )
}
