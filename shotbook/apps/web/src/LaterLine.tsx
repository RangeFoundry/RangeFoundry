/** One quiet line in the statistics on the sessions without a discipline, and the way to add it. */
import { CloseButton, Group, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { disciplinesIn } from '@rangefoundry/session-model'
import { addEnglish, enLater } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useEffect, useMemo, useState } from 'react'
import { showsLine, withoutDiscipline } from './add-later.ts'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import type { Results } from './Results.tsx'
import { hasStatistics } from './setup.ts'
import { readStored, writeStored } from './stored.ts'
import { AnchorLink } from './ui.tsx'

addEnglish(enLater)

/** How many sessions had no discipline when the line was closed, in this browser alone. */
const closedKey = 'shotbook.later-closed'

function readClosed(): number | undefined {
  const stored = readStored(closedKey)
  return stored !== null && /^\d+$/.test(stored) ? Number(stored) : undefined
}

export function LaterLine({ records }: Pick<Results, 'records'>): ReactElement | null {
  const t = useText()
  const { file } = useBook()
  const [closed, setClosed] = useState(readClosed)
  const n = useMemo(() => withoutDiscipline(file, records).length, [file, records])
  // those answered since count no longer: five more are five more than are left
  if (closed !== undefined && n < closed) setClosed(n)
  useEffect(() => {
    if (closed !== undefined) writeStored(closedKey, `${closed}`)
  }, [closed])
  const isFor = !hasStatistics(file) || file.sessions.some((s) => disciplinesIn(s).length > 0)
  if (!isFor || !showsLine(n, closed)) return null
  return (
    <Group className="on-screen" gap={4} mb="sm" wrap="nowrap">
      <Text size="sm" className="link-line">
        {t('later.line', { n })} · <AnchorLink to="/stats/add">{t('later.add')}</AnchorLink>
      </Text>
      <CloseButton
        aria-label={t('close')}
        onClick={() => {
          setClosed(n)
          focusTitle()
        }}
      />
    </Group>
  )
}
