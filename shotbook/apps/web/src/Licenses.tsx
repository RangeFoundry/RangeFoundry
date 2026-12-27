/** The licences of the app and of everything in it, from the file the build writes (vite.config.ts). */
import { Text, Title } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { addEnglish, enLicences } from '@rangefoundry/shotbook-texts'
import { Fragment, type ReactElement, useEffect, useState } from 'react'
import { AnchorLink, NotLoaded, PageHead, PrintButton } from './ui.tsx'

addEnglish(enLicences)

/** The parts of the file: each title stands between two lines of 80 equals signs (license-notices). */
function partsOf(text: string): { title: string; body: string }[] {
  const pieces = text.split(/^={80}\n(.+)\n={80}\n/m).slice(1)
  return pieces.flatMap((title, i) => (i % 2 === 0 ? [{ title, body: pieces[i + 1]?.trim() ?? '' }] : []))
}

/** The text; undefined while it loads, null when it does not. */
function useLicenses(): string | null | undefined {
  const [text, setText] = useState<string | null>()
  useEffect(() => {
    const load = async () => {
      const response = await fetch('./licenses.txt')
      // `pnpm run dev` has no such file and answers with the start page
      if (!response.ok || response.headers.get('Content-Type')?.startsWith('text/html'))
        throw new Error(`licenses.txt: HTTP ${response.status}`)
      setText(await response.text())
    }
    load().catch((e: unknown) => {
      console.error(e)
      setText(null)
    })
  }, [])
  return text
}

export function Licenses(): ReactElement {
  const t = useText()
  const text = useLicenses()
  return (
    <>
      <PageHead
        title={t('licences.title')}
        back={<AnchorLink to="/settings">{t('nav.settings')}</AnchorLink>}
        actions={text && <PrintButton of={{ screen: t('licences.title') }} />}
      />
      <Text mb="md">
        {t('settings.licence')} {t('licences.info')}
      </Text>
      <Text mb="md">{t('licences.notAffiliated')}</Text>
      {text === undefined && <Text c="dimmed">{t('loading.shown')}</Text>}
      {text === null && <NotLoaded>{t('licences.notLoaded')}</NotLoaded>}
      {text && (
        <div lang="en">
          {partsOf(text).map(({ title, body }) => (
            <Fragment key={title}>
              <Title order={2} size="h4" mb="xs" style={{ overflowWrap: 'anywhere' }}>
                {title}
              </Title>
              <Text
                component="pre"
                size="xs"
                mt={0}
                mb="xl"
                ff="monospace"
                style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              >
                {body}
              </Text>
            </Fragment>
          ))}
        </div>
      )}
    </>
  )
}
