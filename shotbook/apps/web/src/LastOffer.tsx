/** What the last session on the same target face was shot with, to take over for all targets of this one with one tap. */
import { Button, Group, Paper, Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { unbroken, useText } from '@rangefoundry/range-ui'
import { type Session, type SetupKey, setupKeys, withSession } from '@rangefoundry/session-model'
import { type ReactElement, useMemo, useState } from 'react'
import { useBook } from './book.tsx'
import { useFitCatalog } from './catalog.ts'
import { focusTitle } from './focus-title.ts'
import { type LastSetup, lastSetup } from './last-session.ts'
import { withOpenSet } from './open-values.ts'
import { useSettings } from './settings.tsx'
import { useSetupValues } from './setup-text.ts'
import { wrapping } from './ui.tsx'

/** The session whose offer the user has closed: it stays closed on the way to a group and back, until another one is closed or the app loads again. */
let closed: string | undefined

/** What to offer `session`, once the catalogue and the `bullets` of its photos are there, and which values that has; nothing once the user has said no. */
export function useLastOffer(session: Session, bullets: ReadonlyMap<string, number> | undefined) {
  const { file } = useBook()
  const catalog = useFitCatalog()
  const [isClosed, setClosed] = useState(closed === session.id)
  const last = useMemo(
    () => (catalog && bullets && !session.test && !isClosed ? lastSetup(file, session, catalog, bullets) : undefined),
    [file, session, catalog, bullets, isClosed],
  )
  const keys = useMemo<readonly SetupKey[]>(() => setupKeys.filter((key) => last?.values[key] !== undefined), [last])
  const close = () => {
    closed = session.id
    setClosed(true)
    focusTitle()
  }
  return { last, keys, isClosed, close }
}

const shown = ['distance', 'cartridgeId', 'ammunitionId', 'weaponId', 'disciplineId'] as const

export function LastOffer(props: { session: Session; last: LastSetup; onClose: () => void }): ReactElement {
  const { session, last, onClose } = props
  const t = useText()
  const { language } = useSettings().display
  const { update } = useBook()
  const values = useSetupValues()(last.values)
  const isThisYear = last.date.slice(0, 4) === session.date.slice(0, 4)
  const title = t('session.asOn', { date: unbroken(dayText(last.date, language, isThisYear ? 'noYear' : 'long')) })
  const take = () => {
    // the button goes with the offer
    focusTitle()
    const ids = new Set(session.groups.map((g) => g.id))
    update((f) => withSession(f, session.id, (s) => withOpenSet(s, ids, last.values)), {
      text: t('session.sharedChanged'),
      action: t('undo'),
      focus: focusTitle,
    })
  }
  return (
    <Paper p="xs" component="section" className="last-offer on-screen" aria-label={title}>
      <Text size="sm" c="dimmed">
        {title}
      </Text>
      <Text size="sm" fw={700} mb="xs" style={{ overflowWrap: 'anywhere' }}>
        {unbroken(shown.flatMap((key) => values[key] ?? []).join(' · '))}
      </Text>
      <Group gap="xs" wrap="nowrap">
        <Button {...wrapping} variant="light" flex={1} onClick={take}>
          {t('session.useThese')}
        </Button>
        <Button {...wrapping} variant="default" onClick={onClose}>
          {t('no')}
        </Button>
      </Group>
    </Paper>
  )
}
