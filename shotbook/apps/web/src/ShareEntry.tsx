/** Share on the page of a discipline or a target of the user's own: the share sheet of the phone with its link, or the link copied. */
import { Button, Text, Textarea } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { addEnglish, enLink } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import { makeLink } from './entry-link.ts'
import { cancelled } from './file-io.ts'

addEnglish(enLink)

/** From here on some messengers cut a link off. */
const longLink = 2000

/** The link of the entry, made before the tap: a browser opens its share sheet only right after one. */
function useLink(kind: 'faces' | 'disciplines', id: string) {
  const { file } = useBook()
  const [link, setLink] = useState<{ url: string | undefined }>()
  useEffect(() => {
    let live = true
    makeLink(file, kind, id).then(
      (url) => live && setLink({ url }),
      // the notice on the part that did not load is there already
      (e: unknown) => console.error(e),
    )
    return () => {
      live = false
    }
  }, [file, kind, id])
  return link
}

export function useShareEntry(
  kind: 'faces' | 'disciplines',
  { id, name }: { id: string; name: string },
): { button: ReactElement; said: ReactElement } {
  const t = useText()
  const link = useLink(kind, id)
  const [outcome, setOutcome] = useState<'copied' | 'failed'>()
  const isSharing = useRef(false)
  const url = link?.url
  const share = async () => {
    // the sheet of the phone can be slow to come, and refuses a second one
    if (url === undefined || isSharing.current) return
    isSharing.current = true
    setOutcome(undefined)
    try {
      if ('canShare' in navigator && navigator.canShare({ url })) await navigator.share({ title: name, url })
      else {
        await navigator.clipboard.writeText(url)
        setOutcome('copied')
      }
    } catch (e) {
      if (!cancelled(e)) {
        console.error(e)
        setOutcome('failed')
      }
    }
    isSharing.current = false
  }
  return {
    button: (
      <Button className="words-wrap" variant="default" disabled={url === undefined} onClick={() => void share()}>
        {t('link.share')}
      </Button>
    ),
    said: (
      <>
        <Text role="status" size="sm" mt="xs">
          {outcome === 'copied' && t('link.copied')}
          {link && url === undefined && t('link.tooLong')}
        </Text>
        {outcome === 'failed' && <Textarea label={t('link.byHand')} value={url ?? ''} readOnly autosize maxRows={6} />}
        {url !== undefined && url.length > longLink && (
          <Text size="sm" mt="xs">
            {t('link.long', { n: url.length })}
          </Text>
        )}
      </>
    ),
  }
}
