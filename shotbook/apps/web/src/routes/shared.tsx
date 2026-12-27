/** Where a photo shared from another app arrives: the user picks the group it belongs to, and its photo screen opens. */
import { Button, Group, Image, Loader, Paper, Stack, Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { useText } from '@rangefoundry/range-ui'
import { findSession, newestFirst, newId, newSession, shownName } from '@rangefoundry/session-model'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useEffect, useState } from 'react'
import { useBook } from '../book.tsx'
import { useDisciplines } from '../catalog.ts'
import { dated } from '../PhotoWays.tsx'
import { movedTo } from '../save-unsaved.ts'
import { useSettings } from '../settings.tsx'
import { dropSharedPhoto, sharedPhoto } from '../shared-photo.ts'
import { ButtonLink, Confirm, PageHead } from '../ui.tsx'
import { unsavedIn, useOpenUnsaved } from '../unsaved.ts'

export const Route = createFileRoute('/shared')({
  component: Shared,
  /** `files`: how many files were shared, when several (service-worker.js). */
  validateSearch: ({ files }: Record<string, unknown>): { files?: number } =>
    typeof files === 'number' && files > 1 ? { files } : {},
})

/** The URL of the shared photo; undefined while it loads, null when there is none. */
function useSharedPhoto(): string | null | undefined {
  const [src, setSrc] = useState<string | null>()
  useEffect(() => {
    let live = true
    let url: string | undefined
    const load = async () => {
      const photo = await sharedPhoto()
      if (!live) return
      url = photo && URL.createObjectURL(photo)
      setSrc(url ?? null)
    }
    load().catch((e: unknown) => {
      console.error(e)
      setSrc(null)
    })
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [])
  return src
}

/** Drops the shared photo, once the user says yes: the app has no other copy. */
function DiscardPhoto(): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  const discard = async () => {
    await dropSharedPhoto()
    await navigate({ to: '/sessions', replace: true })
  }
  return (
    <>
      <Button variant="subtle" onClick={() => setAsking(true)}>
        {t('shared.discard')}
      </Button>
      <Confirm
        opened={asking}
        title={t('photo.discard.title')}
        text={t('photo.discardOpen')}
        action={t('photo.discard.action')}
        onConfirm={() => void discard()}
        onClose={() => setAsking(false)}
      />
    </>
  )
}

function Shared(): ReactElement {
  const t = useText()
  const { file } = useBook()
  const disciplines = useDisciplines()
  const open = useOpenUnsaved()
  const { display } = useSettings()
  const navigate = useNavigate()
  const src = useSharedPhoto()
  const { files } = Route.useSearch()
  if (src === undefined) return <Loader aria-label={t('loading')} />
  if (src === null)
    return (
      <>
        <PageHead title={t('shared.none')} />
        <Text mb="md">{t('shared.none.text')}</Text>
        <ButtonLink to="/sessions">{t('sessions.go')}</ButtonLink>
      </>
    )
  const openIn = (sessionId: string, groupId: string) =>
    void navigate({
      to: '/sessions/$sessionId/groups/$groupId',
      params: { sessionId, groupId },
      search: { photo: 'shared' },
      replace: true,
    })
  const nameOf = (n: number) => t('group.defaultName', { n })
  const inNewSession = async () => {
    const photo = await sharedPhoto()
    const [of] = photo ? await dated([new File([photo], 'shared')]) : []
    const own = unsavedIn(file, 'shared', nameOf, of && { day: of.day })
    open(movedTo(own, newSession(newId(), own.day), nameOf, findSession(file, own.session.id)), { replace: true })
  }
  return (
    <>
      <PageHead title={t('shared.title')} />
      {files && (
        <Text mb="md" fw={700}>
          {t('shared.several', { n: files })}
        </Text>
      )}
      <Image src={src} alt={t('shared.photo')} mah={200} w="auto" maw="100%" fit="contain" mb="md" />
      <Group gap="xs" mb="md">
        <Button onClick={() => void inNewSession()}>{t('sessions.new')}</Button>
        <DiscardPhoto />
      </Group>
      <Stack gap="sm">
        {newestFirst(file)
          .map((s) => ({ s, title: [shownName(s), dayText(s.date, display.language)].filter(Boolean).join(', ') }))
          .map(({ s, title }) => (
            <Paper key={s.id} withBorder p="sm" component="section" aria-label={title}>
              <Title order={2} size="h4" mb="xs" style={{ overflowWrap: 'anywhere' }}>
                {title}
                {s.place && `, ${s.place}`}
              </Title>
              <Group gap="xs">
                {s.groups.map((g) => (
                  <Button key={g.id} variant="default" onClick={() => openIn(s.id, g.id)}>
                    {g.name || t('group.unnamed')}
                  </Button>
                ))}
                <Button
                  variant="subtle"
                  onClick={() =>
                    open(unsavedIn(file, 'shared', nameOf, { from: s.id, disciplines }), { replace: true })
                  }
                >
                  {t('shared.newGroup')}
                </Button>
              </Group>
            </Paper>
          ))}
      </Stack>
    </>
  )
}
