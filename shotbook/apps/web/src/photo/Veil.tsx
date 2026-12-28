/** The sign on the photo that it is being opened or searched. */
import { Group, Loader, Text } from '@mantine/core'
import { formatNumber } from '@rangefoundry/locale-format'
import { useText } from '@rangefoundry/range-ui'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useEffect, useState } from 'react'
import type { PhotoState } from './use-photo.ts'

/** The size of both hole models and their engine, MB. */
export const modelMb = (t: Translate): string => formatNumber(1.6, 1, t.language)

/** How far the download of the hole model is, from the MB so far. */
export const downloadText = (t: Translate, mb: number): string =>
  t('photo.downloading', { done: formatNumber(mb, 1, t.language), mb: modelMb(t) })

/** After this long, ms, the app says that the search takes a while. */
const slowAfter = 8000

/** Whether what is `running` has run for long. */
export function useSlow(running: boolean): boolean {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = running ? setTimeout(() => setSlow(true), slowAfter) : undefined
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [running])
  return slow
}

/** A light veil with what runs now, which lets every tap through to the photo. Not for a screen reader: the status beside the photo tells it. */
export function Veil({ p }: { p: PhotoState }): ReactElement | null {
  const t = useText()
  const slow = useSlow(p.busy !== undefined)
  const { downloaded } = p.model
  if (!p.busy) return null
  // a search with a scale set by hand does not wait for the model
  const searches = downloaded === undefined || p.busy === 'scaling' ? t('photo.searching') : downloadText(t, downloaded)
  return (
    <div className="photo-veil" aria-hidden="true">
      <div>
        <Group gap="xs" wrap="nowrap" justify="center">
          <Loader size="sm" />
          <Text size="sm" fw={700}>
            {p.busy === 'opening' ? t('photo.opening') : searches}
          </Text>
        </Group>
        {slow && (
          <Text size="sm" ta="center">
            {t('photo.slow')}
          </Text>
        )}
      </div>
    </div>
  )
}
