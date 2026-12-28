import { ActionIcon, Group, Text, UnstyledButton } from '@mantine/core'
import { type MouseEventHandler, type ReactElement, type ReactNode, useRef } from 'react'
import { useText } from './text.ts'

export interface ValueButtonProps {
  label: string
  /** The current value; without one the button shows the suggestion, or asks to choose. */
  value: string | undefined
  /** What it says without a value or a suggestion, in place of asking to choose. */
  empty?: string | undefined
  /** The value may take two lines, and keeps its own line ends. */
  twoLines?: boolean | undefined
  /** A value the user has not confirmed: shown lighter, with a button that confirms it. */
  suggestion?: string | undefined
  /** Says that it is not set yet, and where it comes from; or stands below `empty`. One of a value that is `partly` there, if no plain text, names the suggestion itself. */
  mark?: ReactNode
  /** The value is only a part, and the suggestion is what it lacks: both show. */
  partly?: boolean
  onClick: MouseEventHandler<HTMLButtonElement>
  /** Finds the button that opens the picker. */
  id?: string | undefined
  /** The user confirms the suggestion. */
  onConfirm?: () => void
  disabled?: boolean
  /** It opens more rows in the page, not a window. */
  isFolded?: boolean
  /** Says at the right what a tap does, where the value alone does not. */
  action?: string | undefined
}

const tick = (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

/** What the button says: the value, else the suggestion, else what to do; nothing where the mark names the suggestion. */
function ValueText(props: ValueButtonProps & { isLight: boolean }): ReactElement | null {
  const { value, suggestion, empty, twoLines, isLight } = props
  const t = useText()
  if (isLight && props.partly && typeof props.mark !== 'string') return null
  return (
    <Text
      component="span"
      size="sm"
      lh={1.35}
      fw={isLight ? 400 : 700}
      // the clamp has a display of its own
      {...(twoLines ? { lineClamp: 2, style: { whiteSpace: 'pre-line' } } : { display: 'block', truncate: true })}
      c={value ? 'inherit' : 'dimmed'}
    >
      {value ?? suggestion ?? empty ?? t('choose')}
    </Text>
  )
}

/** What a tap does, at the right of the button. */
const ActionWord = ({ children }: { children: string | undefined }): ReactElement | null =>
  children === undefined ? null : (
    <Text
      component="span"
      size="sm"
      c="var(--mantine-color-anchor)"
      px="xs"
      style={{ position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)' }}
    >
      {children}
    </Text>
  )

/** The room of that word. */
const roomFor = (action: string | undefined) => action && { pr: `calc(${action.length}ch + 1.25rem)` }

/** A value to see at a glance, 44 px high; a tap opens its picker. */
export function ValueButton(props: ValueButtonProps): ReactElement {
  const { label, value, suggestion, mark, id, onClick, onConfirm, partly = false, disabled = false } = props
  const t = useText()
  const button = useRef<HTMLButtonElement>(null)
  const open = (value === undefined || partly) && suggestion !== undefined
  const isNoted = open || (value === undefined && props.empty !== undefined && mark !== undefined)
  return (
    <Group
      wrap="nowrap"
      gap={0}
      miw={0}
      h="100%"
      bdrs="md"
      // it only asks: not on paper
      data-empty={(value === undefined && suggestion === undefined) || undefined}
      // no border: it would add to the 44 px of the button
      style={{ outline: `1px ${open ? 'dashed' : 'solid'} var(--mantine-color-dimmed)`, outlineOffset: -1 }}
    >
      <UnstyledButton
        ref={button}
        id={id}
        onClick={onClick}
        disabled={disabled}
        {...(props.isFolded ? { 'aria-expanded': false } : { 'aria-haspopup': 'dialog' })}
        flex={1}
        // words for a screen reader stay in it
        pos="relative"
        miw={0}
        h="100%"
        px="xs"
        py={2}
        bdrs="md"
        {...roomFor(props.action)}
      >
        <Text component="span" display="block" size="xs" lh={1.3} c="dimmed">
          {label}
        </Text>{' '}
        <ValueText {...props} isLight={value === undefined && open} />
        {isNoted && (
          <>
            {' '}
            <Text component="span" display="block" size="xs" lh={1.3} fw={700} style={{ whiteSpace: 'pre-line' }}>
              {mark}
            </Text>
          </>
        )}
        <ActionWord>{props.action}</ActionWord>
      </UnstyledButton>
      {open && (
        <ActionIcon
          variant="subtle"
          aria-label={t('setup.confirm', { what: label, value: suggestion })}
          onClick={() => {
            // this button goes with the suggestion
            button.current?.focus()
            onConfirm?.()
          }}
        >
          {tick}
        </ActionIcon>
      )}
    </Group>
  )
}
