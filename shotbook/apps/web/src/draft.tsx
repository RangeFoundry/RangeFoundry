/** What is typed in a sheet but not set yet: closing the sheet sets it, and asks only before it drops a text that cannot be read. */
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, useState } from 'react'
import { useLeaving } from './leaving.ts'
import { Confirm } from './ui.tsx'

/** Without `save` the text cannot be read. */
export interface Draft {
  save?: () => void
}

/** `finish` is for closing the sheet, which `goOn` does; the sheet draws `question`. */
export function useDraft(): {
  setDraft: (draft: Draft | undefined) => void
  finish: (goOn: () => void) => void
  question: ReactElement
} {
  const t = useText()
  const [draft, setDraft] = useState<Draft>()
  // the sheet handles Back; another way out closes it, and waits here
  const { leave, stay } = useLeaving(draft !== undefined, () => draft?.save === undefined)
  const [closing, setClosing] = useState<() => void>()
  return {
    setDraft,
    finish: (goOn) => {
      if (draft && !draft.save) return setClosing(() => goOn)
      draft?.save?.()
      setDraft(undefined)
      goOn()
    },
    question: (
      <Confirm
        opened={(closing ?? leave) !== undefined}
        title={t('entry.discard.title')}
        text={t('entry.discard')}
        action={t('entry.discard.action')}
        onConfirm={() => {
          setDraft(undefined)
          closing?.()
          leave?.()
        }}
        onClose={() => {
          setClosing(undefined)
          stay()
        }}
      />
    ),
  }
}
