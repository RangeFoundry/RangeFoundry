/** Pieces the screens share: the page head, a number field in display units, confirm dialog, Print. */
import {
  ActionIcon,
  type ActionIconProps,
  Alert,
  Anchor,
  Button,
  type ButtonProps,
  Group,
  Modal,
  type ModalProps,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { useMounted } from '@mantine/hooks'
import { formatQuantity, plainNumber, type Quantity } from '@rangefoundry/locale-format'
import {
  dropClick,
  readNumber,
  twoReadings,
  unbrokenName,
  useSecondTap,
  useText,
  useWindow,
} from '@rangefoundry/range-ui'
import { isEmptyFile } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { createLink, type LinkComponent } from '@tanstack/react-router'
import { type ComponentProps, type ReactElement, type ReactNode, type Ref, useEffect, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { latePart } from './late.ts'
import type { PrintPages } from './PrintPages.tsx'
import { useSettings } from './settings.tsx'

/** For a button whose words may need a second line: a long name, or large text, where also one word may be too wide. */
export const wrapping = {
  h: 'auto',
  py: 8,
  styles: { label: { whiteSpace: 'normal', overflowWrap: 'break-word' } },
} satisfies ButtonProps

const RouterAnchor = createLink(Anchor)

/** A router link drawn as a Mantine anchor; the current page only on its very address, not on the pages under it. */
export const AnchorLink: LinkComponent<typeof Anchor> = (props) => (
  <RouterAnchor activeOptions={{ exact: true }} {...props} />
)

/** A router link drawn as a button. */
export const ButtonLink = createLink((props: ButtonProps & ComponentProps<'a'>) => <Button component="a" {...props} />)

/** A text whose bold words stand between `**`. */
export const withBold = (text: string): ReactNode =>
  text.split('**').map((part, i) => (i % 2 === 1 ? <b key={part}>{part}</b> : part))

/** A line drawing on a 24 px grid, in the colour of the text. */
export const Icon = ({ d, size = 22 }: { d: string; size?: number }): ReactElement => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
    style={{ flex: 'none' }}
  >
    <path d={d} />
  </svg>
)

/** For a title: a word too long for its line is parted with a hyphen where the browser knows how. */
export const titleWrap = {
  overflowWrap: 'break-word',
  hyphens: 'auto',
  // only long words
  hyphenateLimitChars: '12 4 4',
  minWidth: 0,
} as const

export const maker = 'Shotbook by RangeFoundry'

let firstScreen = true

/** Title of a screen and of the browser tab, an optional link back, and its one or two actions. After a change of screen the title gets the focus, so a screen reader says where the user is. */
export function PageHead({
  title,
  heading,
  back,
  actions,
  tight = false,
}: {
  title: string
  /** An `h1` of the screen's own, in place of the plain title. */
  heading?: ReactNode
  back?: ReactNode
  actions?: ReactNode
  /** Less room around it, on a screen that needs its height. */
  tight?: boolean
}): ReactElement {
  useEffect(() => {
    document.title = `${title}, ${maker}`
  }, [title])
  useEffect(() => {
    // the router sets the scroll position
    if (!firstScreen) focusTitle()
    firstScreen = false
  }, [])
  return (
    <Stack {...(tight ? { gap: 0 } : { gap: 4, mb: 'md' })} className={tight ? 'page-head-tight' : undefined}>
      {back && (
        <Text size="sm" className="link-line back-line on-screen" style={{ overflowWrap: 'anywhere' }}>
          {back}
        </Text>
      )}
      <Group justify="space-between" align="center" gap="sm">
        {heading || (
          <Title order={1} size="h2" tabIndex={-1} style={titleWrap}>
            {unbrokenName(title)}
          </Title>
        )}
        {actions && <Group gap="xs">{actions}</Group>}
      </Group>
    </Stack>
  )
}

/** A number typed in the display unit of `quantity`, given and returned in SI; empty is undefined, `positive` refuses 0 and below in SI, and `max` what is above it. A text that is no value gives back the value from before it was typed. */
export function UnitField(props: {
  label: string
  quantity: Quantity
  value: number | undefined
  onChange: (si: number | undefined) => void
  positive?: boolean
  /** SI */
  max?: number
  /** What is wrong with the value where it stands. */
  wrong?: string | undefined
  /** Shown while the field is empty, with a button that confirms it. */
  suggestion?: number | undefined
}): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { label, quantity, value, onChange, positive = false, max = Infinity } = props
  const unit = display.units[quantity]
  const textOf = (x: number) => formatQuantity(quantity, display.units, x, display.language)
  const [text, setText] = useState(() => (value === undefined ? '' : textOf(value)))
  const suggestion = text === '' ? props.suggestion : undefined
  const field = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  // the value when the field was entered: the first digits of a refused text are no value to keep
  const before = useRef(value)
  const refuse = (why: string) => {
    setError(why)
    onChange(before.current)
  }
  const change = (next: string) => {
    setText(next)
    const x = readNumber(next, display.language)
    if (next.trim() === '') {
      setError(undefined)
      onChange(undefined)
    } else if (x === undefined) refuse(twoReadings(next, display.language, t) ?? t('field.number'))
    else if (positive && unit.toSi(x) <= 0) refuse(t('field.positive'))
    else if (unit.toSi(x) > max)
      refuse(t('field.atMost', { max: plainNumber(Math.floor(unit.fromSi(max)), display.language) }))
    else {
      setError(undefined)
      onChange(si(unit.toSi(x)))
    }
  }
  return (
    <TextInput
      ref={field}
      label={`${label} (${unit.symbol})`}
      value={text}
      {...(suggestion !== undefined && {
        placeholder: textOf(suggestion),
        description: t('setup.suggestion'),
        inputWrapperOrder: ['label', 'input', 'description', 'error'],
        rightSectionWidth: 44,
        rightSection: (
          <ActionIcon
            variant="subtle"
            aria-label={t('setup.confirm', { what: label, value: textOf(suggestion) })}
            onClick={() => {
              // this button goes with the suggestion
              field.current?.focus()
              setText(textOf(suggestion))
              onChange(suggestion)
            }}
          >
            <Icon d="M5 12.5l4.5 4.5L19 7.5" />
          </ActionIcon>
        ),
      })}
      inputMode="decimal"
      autoComplete="off"
      error={[error, props.wrong].filter(Boolean).join(' ') || undefined}
      onFocus={() => {
        before.current = value
      }}
      onChange={(e) => change(e.currentTarget.value)}
    />
  )
}

/** A dialog with a question, its `text` and its buttons. It may open where another one was just answered: it takes neither the second click of a double click nor a key still held. */
export function Question({ text, children, ...modal }: { text: ReactNode } & ModalProps): ReactElement {
  const { zIndex } = useWindow(modal.opened, modal.onClose, modal.closeOnEscape === false)
  const dropSecond = useSecondTap(modal.opened)
  // closed at the first render: the window notes where the focus was only as it turns open
  const isMounted = useMounted()
  // the Escape that closes a sheet and so asks would reach this window too, and close it again
  const [listening, setListening] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setListening(modal.opened))
    return () => clearTimeout(timer)
  }, [modal.opened])
  return (
    <Modal
      centered
      zIndex={zIndex}
      {...modal}
      opened={isMounted && modal.opened}
      closeOnEscape={listening && modal.closeOnEscape !== false}
      onClickCapture={(e) => {
        // the system counts the clicks: 2 for the second one of a double click, wherever the first one went
        if (e.detail > 1) dropClick(e)
        else dropSecond(e)
      }}
    >
      {/* the first focus is on no button, so that Enter presses none */}
      <Stack gap="xs" mb="md" tabIndex={-1} data-autofocus style={{ outline: 'none' }}>
        {text}
      </Stack>
      <Group justify="flex-end" gap="xs">
        {children}
      </Group>
    </Modal>
  )
}

/** Asks before an action that cannot be undone. */
export function Confirm(props: {
  opened: boolean
  title: string
  /** What the action is for, such as the session it deletes. */
  subject?: string
  text: ReactNode
  action: string
  /** The button of what is best done first: the filled one, between Cancel and the action. */
  first?: ReactNode
  /** The action has to wait. */
  disabled?: boolean
  onConfirm: () => void
  onClose: () => void
}): ReactElement {
  const t = useText()
  return (
    <Question
      opened={props.opened}
      onClose={props.onClose}
      title={props.title}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={
        <>
          {props.subject && (
            <Text fw={700} style={{ overflowWrap: 'anywhere' }}>
              {props.subject}
            </Text>
          )}
          <Text>{props.text}</Text>
        </>
      }
    >
      <Button variant="default" onClick={props.onClose}>
        {t('cancel')}
      </Button>
      {props.first}
      <Button
        {...wrapping}
        variant={props.first ? 'outline' : 'filled'}
        color="red"
        disabled={props.disabled ?? false}
        onClick={() => {
          props.onConfirm()
          props.onClose()
        }}
      >
        {props.action}
      </Button>
    </Question>
  )
}

/** The button of a menu of actions. */
export function MenuButton(
  props: ActionIconProps & { 'aria-label': string; onClick: () => void; ref?: Ref<HTMLButtonElement> },
): ReactElement {
  return (
    <ActionIcon variant="default" {...props}>
      <Icon d="M12 5h.01M12 12h.01M12 19h.01" size={24} />
    </ActionIcon>
  )
}

/** Loads the app again while something is not stored here: `ask` asks first, `ifNeeded` only when work would be lost. The screen draws `question`. */
export function useAskedReload(): { ask: () => void; ifNeeded: () => void; question: ReactElement } {
  const t = useText()
  const { file, dirty, notStored, reload } = useBook()
  const [asked, setAsked] = useState(false)
  const ask = () => setAsked(true)
  const askIfLost = dirty && !isEmptyFile(file) ? ask : reload
  return {
    ask,
    // the browser itself asks where a save is still under way
    ifNeeded: notStored === undefined ? () => location.reload() : askIfLost,
    question: (
      <Confirm
        opened={asked}
        title={t('save.reload.title')}
        text={t('save.reload')}
        action={t('reload')}
        onConfirm={reload}
        onClose={() => setAsked(false)}
      />
    ),
  }
}

/** Says that a part of the app did not load, with a button to try again; with `sayKept` also that the sessions are on this device, when they are. */
export function NotLoaded({ children, sayKept }: { children: string; sayKept?: boolean }): ReactElement {
  const t = useText()
  const { holdsWork, notStored, savingSince } = useBook()
  const { ifNeeded, question } = useAskedReload()
  const kept = sayKept && holdsWork && !notStored && savingSince === undefined
  return (
    <Alert color="red" variant="outline" p="xs" mb="sm">
      <Text size="sm" mb="xs">
        {kept ? [children, t('broken.kept')].join(' ') : children}
      </Text>
      {/* browsers may keep a failed import until the page is loaded again; Safari on an iPhone does not ask by itself */}
      <Button variant="default" onClick={ifNeeded}>
        {t('entry.reloadApp')}
      </Button>
      {question}
    </Alert>
  )
}

const usePages = latePart(() => import('./PrintPages.tsx'))

/** In an app from the Home Screen of an iPhone, window.print() does nothing and says nothing. */
export const canPrint = (): boolean => navigator.standalone !== true

/** The address of the page that waits for its print window. */
let asked: string | undefined

/** Opens the print window, once for two presses: when each photo on the paper can be drawn, and the menu that asked for it is gone. Nothing prints where the user has left by then. */
export async function printPage(): Promise<void> {
  const { href } = location
  if (asked === href) return
  asked = href
  const photos = document.querySelectorAll<HTMLImageElement>('.print-sheet img')
  await Promise.all([...photos].map((photo) => photo.decode().catch(() => undefined)))
  // it goes with a movement; one that stays is not on the paper either
  for (let i = 0; i < 25 && document.querySelector('[data-portal] [role="dialog"]'); i++)
    await new Promise((resolve) => setTimeout(resolve, 20))
  if (location.href === href) window.print()
  // the second press of a double click may wait until the window is closed
  setTimeout(() => {
    if (asked === href) asked = undefined
  }, 500)
}

/** On paper while the page to print is not there: nothing of the screen, which may tell a load. */
export function NoScreen(): ReactElement {
  const t = useText()
  // the browser may print the title, which has the name of the session or the group
  useEffect(() => {
    let title = ''
    const before = () => {
      title ||= document.title
      document.title = maker
    }
    const after = () => {
      if (title) document.title = title
      title = ''
    }
    window.addEventListener('beforeprint', before)
    // as useOnPaper has it
    for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, after)
    return () => {
      after()
      window.removeEventListener('beforeprint', before)
      for (const event of ['pointerdown', 'keydown']) window.removeEventListener(event, after)
    }
  }, [])
  return (
    <style>{`@media print { body > * { display: none !important } body::after { content: "${t('loading.failed')}" } }`}</style>
  )
}

/** In place of Print, when its part did not load. */
export function PrintFailed(): ReactElement {
  const t = useText()
  return <Text size="sm">{canPrint() && `${t('print')} · ${t('loading.failed')}`}</Text>
}

/** Print on this screen, and what the printer gets of it: both load after the screen. */
export function PrintButton(props: ComponentProps<typeof PrintPages>): ReactElement {
  const part = usePages(true)
  if (part && part !== 'failed') return <part.PrintPages {...props} />
  return (
    <>
      {!('screen' in props.of) && <NoScreen />}
      {/* the list of sessions has Print in a menu */}
      {part && !('query' in props.of) && <PrintFailed />}
    </>
  )
}
