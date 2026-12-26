/** Print on the pages that are no session, group or comparison. A page of text prints as it is, with the margins and the foot of all printed pages; one of the Library has a page of its own, which loads when it is wanted. */
import { Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { latePart } from './late.ts'
import type { PrintableRecord } from './PrintRecord.tsx'
import listCss from './print-list.css?inline'
import { PrintFoot, PrintNow, useOnPaper } from './print-page.tsx'
import screenCss from './print-screen.css?inline'
import { PrintFailed } from './ui.tsx'

/** The screen itself under its title. That of the sessions is a list, with what it is searched for; its Print stands in a menu. */
type PrintableScreen = { screen: string; query?: undefined } | { screen: string; query: string }

export type PrintablePage = PrintableRecord | PrintableScreen

const useRecord = latePart(() => import('./PrintRecord.tsx'))

function PrintScreen({ of: { screen, query } }: { of: PrintableScreen }): ReactElement {
  const t = useText()
  // what is folded is opened for the paper alone
  useLayoutEffect(() => {
    const folded = [...document.querySelectorAll<HTMLDetailsElement>('main details:not([open])')]
    for (const fold of folded) fold.open = true
    return () => {
      for (const fold of folded) fold.open = false
    }
  }, [])
  return (
    <>
      <style>{query === undefined ? screenCss : screenCss + listCss}</style>
      {query && (
        <Text className="on-paper">
          {t('sessions.search')}: {query}
        </Text>
      )}
      {/* after all of the screen */}
      {createPortal(<PrintFoot foot={screen} />, document.querySelector('main') ?? document.body)}
    </>
  )
}

export function PrintPages({ of }: { of: PrintablePage }): ReactElement | null {
  const isScreen = 'screen' in of
  const record = useRecord(!isScreen)
  const isOn = useOnPaper()
  if (record === 'failed') return <PrintFailed />
  if (!isScreen) return record ? <record.PrintRecord of={of} /> : null
  return (
    <>
      {of.query === undefined && <PrintNow />}
      {isOn && <PrintScreen of={of} />}
    </>
  )
}
