/** Printing a session, a group, a comparison or the results of a discipline: pages of its own take the place of the screen on paper, also for the print command of the browser. */
import { Button } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, useState } from 'react'
import type { Action } from './ActionMenu.tsx'
import { latePart } from './late.ts'
import type { Printed } from './PrintSheet.tsx'
import { useScoring } from './scoring.ts'
import { Icon } from './ui.tsx'

// asked for once the screen is there: the print command of the browser waits for nothing
const usePart = latePart(() => import('./PrintSheet.tsx'))

// from here, so that they are in one file with this part: each file more adds to the first load
export { useGroupResult } from './group-result.ts'
export { useWeather } from './weather.ts'

/** The entry that prints `of`, and what the screen has to hold for it; nothing prints without one. */
export function usePrint(of: Printed | undefined): { action: Action | undefined; sheet: ReactElement | undefined } {
  const t = useText()
  const part = usePart(of !== undefined)
  const { faces, disciplines, cartridges } = useScoring()
  const [asking, setAsking] = useState(false)
  const isReady = part !== undefined && part !== 'failed'
  return {
    // in an app from the Home Screen of an iPhone, window.print() does nothing and says nothing
    action:
      of && navigator.standalone !== true
        ? {
            label: part === 'failed' ? `${t('print')} · ${t('loading.failed')}` : t('print'),
            icon: <Icon d="M7 8V4h10v4M7 17H4V8h16v9h-3M7 14h10v6H7z" size={20} />,
            run: () => ('group' in of && of.photo ? setAsking(true) : window.print()),
            disabled: !(isReady && faces && disciplines && cartridges),
          }
        : undefined,
    sheet: of && isReady ? <part.PrintSheet of={of} asking={asking} onClose={() => setAsking(false)} /> : undefined,
  }
}

/** The button that prints `of`, where the browser can. */
export function PrintButton({ of }: { of: Printed }): ReactElement {
  const { action, sheet } = usePrint(of)
  return (
    <>
      {action && (
        <Button variant="default" leftSection={action.icon} disabled={action.disabled ?? false} onClick={action.run}>
          {action.label}
        </Button>
      )}
      {sheet}
    </>
  )
}
