/** Files the system opens the app with; OpenQuestion.tsx has the questions before one changes the sessions on this device. */
import { closeAllWindows } from '@rangefoundry/range-ui'
import { newId } from '@rangefoundry/session-model'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useState } from 'react'
import { useBook } from './book.tsx'

declare module '@tanstack/react-router' {
  interface HistoryState {
    launch?: string
  }
}

/** A file the system opened the app with. */
interface Launch {
  id: string
  handle: FileSystemFileHandle
  /** `leaving`: on the way to the sessions screen, which an open photo with corrections may refuse. */
  step: 'waiting' | 'leaving' | 'opening'
}

/** The step after the one `launch` is at, once it can be taken. */
function nextStep(launch: Launch | undefined, arrived: boolean): Launch['step'] | undefined {
  if (launch?.step === 'waiting') return 'leaving'
  return launch?.step === 'leaving' && arrived ? 'opening' : undefined
}

/** Opens the Shotbook files the user opened in the system, such as with a double click, one after the other; Chromium on a desktop only. */
export function LaunchedFile(): null {
  const { open, asking, old } = useBook()
  const navigate = useNavigate()
  const [launches, setLaunches] = useState<readonly Launch[]>([])
  const [first] = launches
  const arrivedAt = useLocation({ select: (l) => l.state.launch })
  const arrived = first !== undefined && first.id === arrivedAt
  // the questions of the file before it come first
  const step = asking || old ? undefined : nextStep(first, arrived)
  if (step) setLaunches(([l, ...rest]) => (l ? [{ ...l, step }, ...rest] : rest))
  const leaving = first?.step === 'leaving' ? first.id : undefined
  useEffect(() => {
    if (leaving === undefined) return
    // what is typed in an open sheet is kept
    closeAllWindows()
    void navigate({ to: '/sessions', state: { launch: leaving } })
  }, [leaving, navigate])
  const opening = first?.step === 'opening' ? first.handle : undefined
  const openNow = useEffectEvent(
    (handle: FileSystemFileHandle) => void open(handle).then(() => setLaunches((l) => l.slice(1))),
  )
  useEffect(() => {
    if (opening) openNow(opening)
  }, [opening])
  const onLaunch = useEffectEvent((handle: FileSystemFileHandle) => {
    // one that did not get to the sessions screen was refused there, and does not open later
    const refused = first?.step === 'leaving' && !arrived
    setLaunches((l) => [...(refused ? l.slice(1) : l), { id: newId(), handle, step: 'waiting' }])
  })
  useEffect(() => {
    window.launchQueue?.setConsumer(({ files }) => {
      const handle = files?.[0]
      if (handle) onLaunch(handle)
    })
  }, [])
  return null
}
