/** The photos chosen together, one tap from each other: small pictures, each with what became of it. */
import { Text, UnstyledButton, VisuallyHidden } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { addEnglish, enBatch } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useEffect, useState } from 'react'
import { useCurrentInView } from './GroupNav.tsx'
import { useLeaving } from './leaving.ts'
import { useSearching } from './photo/searched.ts'
import { thumbOf } from './photo/thumb.ts'
import { Confirm, Icon } from './ui.tsx'
import type { Batch, BatchPhoto } from './unsaved.ts'

addEnglish(enBatch)

function Thumb({ photo }: { photo: File | undefined }): ReactElement {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    let isShown = true
    if (photo) void thumbOf(photo).then((made) => isShown && setSrc(made))
    return () => {
      isShown = false
    }
  }, [photo])
  return (
    <span className="batch-thumb">
      {src ? <img src={src} alt="" /> : <Icon d="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5" />}
    </span>
  )
}

/** Asks before the photos still to check are left from a screen of one that is saved; an open one asks for itself. */
function LeaveQuestion({ n }: { n: number }): ReactElement {
  const t = useText()
  const { leave, stay } = useLeaving(n > 0, () => true)
  return (
    <Confirm
      opened={leave !== undefined}
      title={t('photo.batch.stop')}
      text={t('photo.batch.rest', { n })}
      action={t('photo.discard.action')}
      onConfirm={() => leave?.()}
      onClose={stay}
    />
  )
}

/** `at` is the place of the photo on the screen, and `asks` how many are to be asked about before the screen is left. */
export function BatchNav(props: { batch: Batch; at: number; asks: number; onGo: (at: number) => void }): ReactElement {
  const { batch, at, asks, onGo } = props
  const t = useText()
  const list = useCurrentInView(`${at}`)
  const searching = useSearching()
  const stateOf = ({ start, saved, isSkipped }: BatchPhoto) => {
    if (saved) return t('photo.batch.saved')
    if (start === searching) return t('photo.batch.searching')
    return t(isSkipped ? 'photo.batch.skipped' : 'photo.batch.toCheck')
  }
  return (
    <nav className="group-nav batch-nav" aria-label={t('photo.batch.nav')}>
      <ul ref={list}>
        {batch.photos.map((photo, i) => {
          const [n, state] = [i + 1, stateOf(photo)]
          return (
            <li key={n}>
              <UnstyledButton aria-current={i === at || undefined} onClick={() => i !== at && onGo(i)}>
                <Thumb photo={photo.start instanceof File ? photo.start : undefined} />
                <VisuallyHidden component="span">{t('photo.batch', { n, all: batch.photos.length })}, </VisuallyHidden>
                <b aria-hidden="true">{n}</b>
                <Text span size="xs" lh={1.2}>
                  {state}
                </Text>
              </UnstyledButton>
            </li>
          )
        })}
      </ul>
      <LeaveQuestion n={asks} />
    </nav>
  )
}
