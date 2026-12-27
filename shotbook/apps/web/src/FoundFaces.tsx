/** The faces that photos showed on several targets of a session, to confirm all at once. */
import { Button, Paper, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { type Session, shotFaceId, withGroupSetup, withSession } from '@rangefoundry/session-model'
import { isOffFace } from '@rangefoundry/session-stats'
import { addEnglish, enBatch } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { useScoring } from './scoring.ts'

addEnglish(enBatch)

/** Says which were found, and how often each; nothing for a single target, which has its own tick, nor for one that is not of the discipline. */
export function FoundFaces({ session }: { session: Session }): ReactElement | null {
  const t = useText()
  const { update } = useBook()
  const records = useScoring()
  const { faces, disciplines } = records
  if (!faces || !disciplines) return null
  const found = new Map(
    session.groups.flatMap((g) => {
      const faceId = g.faceId === undefined ? shotFaceId(g) : undefined
      return faceId === undefined || isOffFace({ ...g, faceId }, records) ? [] : [[g.id, faceId]]
    }),
  )
  const n = found.size
  if (n < 2) return null
  const confirm = () =>
    update(
      (f) =>
        withSession(f, session.id, (s) => ({
          ...s,
          groups: s.groups.map((g) => (found.has(g.id) ? withGroupSetup(g, { faceId: found.get(g.id) }) : g)),
        })),
      { text: t('session.facesConfirmed', { n }), action: t('undo.face'), focus: focusTitle },
    )
  return (
    // the look of a suggestion
    <Paper p="xs" style={{ outline: '1px dashed var(--mantine-color-dimmed)', outlineOffset: -1 }}>
      <Text size="xs" c="dimmed">
        {t('setup.face')}
      </Text>
      {[...Map.groupBy(found.values(), (id) => id)].map(([id, its]) => (
        <Text key={id} size="sm">
          {its.length} × {findById(faces, id)?.name ?? id}
        </Text>
      ))}
      <Text size="xs" fw={700}>
        {t('setup.from.photo')}
      </Text>
      <Text size="sm" mb="xs">
        {t('session.facesScore')}
      </Text>
      <Button
        variant="default"
        onClick={() => {
          // this button goes with the suggestions
          focusTitle()
          confirm()
        }}
      >
        {t('session.confirmFaces', { n })}
      </Button>
    </Paper>
  )
}
