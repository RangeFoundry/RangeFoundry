/** A free text with short notes to tap below it, for a sheet. */
import { Box, Chip, Group, Textarea } from '@mantine/core'
import { addNote, hasNote, removeNote } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { useText } from './text.ts'

/** What is offered to someone who has no notes of their own yet. */
const common = ['newScope', 'cleanBarrel', 'warmBarrel', 'rest'] as const

/** How many are offered, and on a phone: more would push away what stands below. */
const [offered, onPhone] = [6, 4]

/** The note of a session to type, or to add and take out with a tap. `earlier` are the user's own, best first. */
export function NoteField(props: {
  value: string | undefined
  onChange: (text: string) => void
  earlier: readonly string[]
}): ReactElement {
  const { value, onChange, earlier } = props
  const t = useText()
  const own = new Set(earlier.map((n) => n.toLowerCase()))
  const more = common.map((c) => t(`note.${c}`)).filter((n) => !own.has(n.toLowerCase()))
  return (
    <Box>
      <Textarea
        // the title of its sheet says already what it is
        aria-label={t('session.notes')}
        description={t('note.where')}
        size="md"
        autosize
        minRows={1}
        value={value ?? ''}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      <Group gap={6} mt={6} role="group" className="note-pick" aria-label={t('note.pick')}>
        {[...earlier, ...more].slice(0, offered).map((note, i) => (
          <Chip
            key={note}
            size="md"
            {...(i >= onPhone && { visibleFrom: 'sm' })}
            checked={hasNote(value, note)}
            onChange={(on) => onChange(on ? addNote(value, note) : removeNote(value, note))}
          >
            {note}
          </Chip>
        ))}
      </Group>
    </Box>
  )
}
