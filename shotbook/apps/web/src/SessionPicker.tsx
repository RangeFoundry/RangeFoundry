/** The session an unsaved group goes into: one of the day of its photo or of today, or a new one. */
import { Button, Stack, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { Sheet, sessionLabel, shown, useMoreRows, useText, ValueButton } from '@rangefoundry/range-ui'
import { findSession, newId, newSession, type Session, type Setup, today } from '@rangefoundry/session-model'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { useCartridges } from './catalog.ts'
import { useSettings } from './settings.tsx'
import { sessionsOn, type Unsaved } from './unsaved.ts'

/** What the last group of `s` was shot with, or what the session says before it has one. */
const lastOf = (s: Session): Setup => s.groups.at(-1) ?? s

/** Sessions to choose from, each with what was shot last in it, and a new one. */
export function SessionChoices(props: {
  sessions: readonly Session[]
  /** The id of the one it is in. */
  current?: string
  /** Without a session a new one. */
  onPick: (session: Session | undefined) => void
  disabled?: boolean
}): ReactElement {
  const { sessions, current, onPick, disabled = false } = props
  const t = useText()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const [shownRows, end] = useMoreRows(sessions.length)
  const line = (s: Session) => {
    const { cartridgeId, distance } = lastOf(s)
    return [
      findById(cartridges ?? [], cartridgeId ?? '')?.name ?? cartridgeId,
      distance === undefined ? undefined : shown('range', display, distance),
      t('count.groups', { n: s.groups.length }),
    ]
      .filter(Boolean)
      .join(' · ')
  }
  const row = (id: string) =>
    ({
      mih: 56,
      justify: 'start',
      disabled,
      variant: id === current ? 'filled' : 'default',
      'aria-current': id === current || undefined,
    }) as const
  return (
    <Stack gap="xs" pb="md">
      {sessions.slice(0, shownRows).map((s) => (
        <Button
          key={s.id}
          {...row(s.id)}
          h="auto"
          py={6}
          styles={{ label: { whiteSpace: 'normal', textAlign: 'start', overflowWrap: 'anywhere' } }}
          onClick={() => onPick(s)}
        >
          <span>
            {sessionLabel(s, display.language)}
            <Text component="span" display="block" size="sm">
              {line(s)}
            </Text>
          </span>
        </Button>
      ))}
      {end}
      <Button {...row('new')} onClick={() => onPick(undefined)}>
        {t('sessions.new')}
      </Button>
    </Stack>
  )
}

export function SessionPicker(props: { own: Unsaved; onPick: (session: Session) => void }): ReactElement {
  const { session, from, day } = props.own
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const [open, setOpen] = useState(false)
  const existing = [
    ...new Set([...file.sessions.filter((s) => s.id === from), ...sessionsOn(file, day), ...sessionsOn(file, today())]),
  ]
  const isNew = !findSession(file, session.id)
  const pick = (next: Session | undefined) => {
    setOpen(false)
    // the one there is keeps what was set for it
    if (next ? next.id !== session.id : !isNew) props.onPick(next ?? newSession(newId(), day))
  }
  return (
    <>
      <ValueButton
        label={t('setup.session')}
        value={isNew ? t('sessions.new') : sessionLabel(session, display.language)}
        // without a session of the day or of today there is only the new one
        disabled={existing.length === 0}
        onClick={() => setOpen(true)}
      />
      <Sheet title={t('setup.session')} opened={open} onClose={() => setOpen(false)}>
        <SessionChoices sessions={existing} current={isNew ? 'new' : session.id} onPick={pick} />
      </Sheet>
    </>
  )
}
