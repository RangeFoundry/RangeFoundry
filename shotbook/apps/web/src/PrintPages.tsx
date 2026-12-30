/** Print on the pages that are no session, group or comparison. A page of text prints as it is, with the margins and the foot of all printed pages; one of the Library has a page of its own, which loads when it is wanted. */
import { useText } from '@rangefoundry/range-ui'
import type { Session } from '@rangefoundry/session-model'
import { type ReactElement, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { latePart } from './late.ts'
import type { PrintableRecord } from './PrintRecord.tsx'
import { PrintSessions } from './PrintSessions.tsx'
import { PrintFoot, PrintNow, PrintPage, useOnPaper } from './print-page.tsx'
import screenCss from './print-screen.css?inline'
import { NoScreen, PrintFailed } from './ui.tsx'

/** The screen itself under its title. */
interface PrintableScreen {
  screen: string
}

/** The list of sessions, with what it is searched for; its Print stands in a menu. */
interface PrintableSessions {
  sessions: readonly Session[]
  query: string
}

export type PrintablePage = PrintableRecord | PrintableScreen | PrintableSessions

const useRecord = latePart(() => import('./PrintRecord.tsx'))

function PrintScreen({ of: { screen } }: { of: PrintableScreen }): ReactElement {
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
      <style>{screenCss}</style>
      {/* after all of the screen */}
      {createPortal(<PrintFoot foot={screen} />, document.querySelector('main') ?? document.body)}
    </>
  )
}

export function PrintPages({ of }: { of: PrintablePage }): ReactElement | null {
  const t = useText()
  const isRecord = !('screen' in of || 'sessions' in of)
  const record = useRecord(isRecord)
  const isOn = useOnPaper()
  if ('sessions' in of)
    return isOn ? (
      <PrintPage foot={t('nav.sessions')}>
        <PrintSessions {...of} />
      </PrintPage>
    ) : null
  if ('screen' in of)
    return (
      <>
        <PrintNow />
        {isOn && <PrintScreen of={of} />}
      </>
    )
  if (!record || record === 'failed')
    return (
      <>
        <NoScreen />
        {record && <PrintFailed />}
      </>
    )
  return <record.PrintRecord of={of} />
}
