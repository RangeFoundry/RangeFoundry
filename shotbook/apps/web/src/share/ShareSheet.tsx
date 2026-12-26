/** Asks whether to share the photo whose shots were just added, and sends it after a yes. */
import { Alert, Button, Checkbox, CopyButton, Group, Loader, Stack, Text, TextInput } from '@mantine/core'
import { type Answers, cleanPhoto, type Marks, type Offer, type Problem, uploadBody } from '@rangefoundry/photo-sharing'
import { cleanName, maxName } from '@rangefoundry/photo-upload'
import { Sheet, useText } from '@rangefoundry/range-ui'
import type { TextKey } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useEffect, useState } from 'react'
import { withOwner } from '../owner.ts'
import { readStored, writeStored } from '../stored.ts'
import { withBold } from '../ui.tsx'
import { type ConsentKey, consentVersion } from './consent.ts'
import { withContact } from './contact.tsx'
import { sharing } from './index.ts'

export const problemText = {
  offline: 'share.problem.offline',
  full: 'share.problem.full',
  'daily-limit': 'share.problem.dailyLimit',
  'too-many': 'share.problem.tooMany',
  failed: 'share.problem.failed',
  'rights-to': 'share.problem.rightsTo',
  gone: 'share.problem.gone',
  off: 'share.off',
  deleting: 'share.state.deleting',
  lost: 'share.state.lost',
} as const satisfies Record<Problem, TextKey>

/** The very file that is sent, with its marks: dashed ones are unsure. */
function Preview({ src, marks }: { src: string; marks: Marks }): ReactElement {
  const t = useText()
  const { width, height } = marks.image
  const line = width / 250
  const all = [
    ...marks.shots.map((m) => ({ ...m, dash: undefined })),
    ...marks.unsure.map((m) => ({ ...m, dash: line * 2 })),
  ]
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t('share.preview')} style={{ maxHeight: '40dvh' }}>
      <image href={src} width={width} height={height} />
      {all.map((m) => (
        <g key={`${m.x_px} ${m.y_px} ${m.dash}`} fill="none" strokeDasharray={m.dash}>
          <circle
            cx={m.x_px}
            cy={m.y_px}
            r={(m.diameter_px ?? width / 50) / 2 + line}
            stroke="#fff"
            strokeWidth={line * 2}
          />
          <circle
            cx={m.x_px}
            cy={m.y_px}
            r={(m.diameter_px ?? width / 50) / 2 + line}
            stroke="#c2255c"
            strokeWidth={line}
          />
        </g>
      ))}
    </svg>
  )
}

/** The name, for the next photo. */
const nameKey = 'shotbook.shared-name'

/** What is sent and what for, and the user's yes. */
function Ask(props: {
  src: string
  marks: Marks
  sending: boolean
  onSend: (answers: Answers) => void
  onClose: () => void
}): ReactElement {
  const { src, marks, sending } = props
  const t = useText()
  // only texts that are kept by version
  const say = (key: ConsentKey) => t.message({ key, values: withOwner })
  const [noNames, setNoNames] = useState(false)
  const [ownPhoto, setOwnPhoto] = useState(false)
  const [allMarked, setAllMarked] = useState(false)
  const [publicOk, setPublicOk] = useState(false)
  const [typed, setTyped] = useState(() => readStored(nameKey) ?? '')
  const name = cleanName(typed)
  const box = (label: ConsentKey, checked: boolean, set: (on: boolean) => void, description?: ConsentKey) => (
    <Checkbox
      size="md"
      label={say(label)}
      description={description && say(description)}
      checked={checked}
      disabled={sending}
      onChange={(e) => set(e.currentTarget.checked)}
    />
  )
  const send = () => {
    writeStored(nameKey, name)
    props.onSend({
      allMarked,
      ownPhoto,
      publicOk,
      submittedBy: name,
      rightsTo: withOwner.owner,
      consentVersion,
      consentLanguage: t.language,
    })
  }
  return (
    <>
      <Preview src={src} marks={marks} />
      <Text size="sm">{withContact(say('share.responsible'), true)}</Text>
      {(['share.what', 'share.use', 'share.terms', 'share.check', 'share.canDelete'] as const).map((key) => (
        <Text key={key} size="sm">
          {withBold(say(key))}
        </Text>
      ))}
      {box('share.ownPhoto', ownPhoto, setOwnPhoto)}
      {box('share.noNames', noNames, setNoNames)}
      {box('share.allMarked', allMarked, setAllMarked)}
      <TextInput
        label={say('share.name')}
        description={say('share.name.hint')}
        value={typed}
        maxLength={maxName}
        autoComplete="off"
        disabled={sending}
        onChange={(e) => setTyped(e.currentTarget.value)}
      />
      {box('share.publicOk', publicOk, setPublicOk, name === undefined ? undefined : 'share.publicOk.name')}
      {!sending && (
        <Group gap="xs" grow>
          <Button disabled={!noNames || !ownPhoto} onClick={send}>
            {say('share.send')}
          </Button>
          <Button variant="default" onClick={props.onClose}>
            {say('share.dontSend')}
          </Button>
        </Group>
      )}
    </>
  )
}

/** Answers to try an upload with, before the user gave any. */
const anyAnswers: Answers = {
  allMarked: false,
  ownPhoto: true,
  publicOk: false,
  rightsTo: withOwner.owner,
  consentVersion,
  consentLanguage: 'en',
}

type Step = 'asking' | 'sending' | 'sent' | 'notStored' | 'cannot' | Problem

/** The id of a photo the server has or may have: with it the user can write about the photo when the list is lost. */
function PhotoId({ id }: { id: string }): ReactElement {
  const t = useText()
  return (
    <Stack gap="xs" align="flex-start" mt="xs">
      <Text size="sm">{withContact(t('share.keepId', withOwner), true)}</Text>
      <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
        {t('share.id', { id })}
      </Text>
      <CopyButton value={id}>
        {({ copied, copy }) => (
          <Button variant="default" onClick={copy}>
            {t(copied ? 'share.copied' : 'share.copyId')}
          </Button>
        )}
      </CopyButton>
    </Stack>
  )
}

/** What became of the photo; `unsure` when no answer told whether it arrived. */
function Outcome({ step, unsure }: { step: Exclude<Step, 'asking'>; unsure: boolean }): ReactElement {
  const t = useText()
  if (step === 'sending')
    return (
      <Group gap="xs">
        <Loader size="sm" aria-hidden="true" />
        <Text>{t('share.sending')}</Text>
      </Group>
    )
  if (step === 'sent') return <Text>{t('share.sent')}</Text>
  if (step === 'notStored' || step === 'cannot')
    return (
      <Alert color="red" variant="outline" p="xs">
        {t(`share.${step}`)}
      </Alert>
    )
  const cannotBeSent = step === 'gone' || step === 'off' || step === 'deleting' || step === 'lost'
  return (
    <Alert
      color="orange"
      variant="outline"
      p="xs"
      title={withContact(t.message({ key: problemText[step], values: withOwner }), true)}
    >
      {!cannotBeSent && (unsure ? t('share.unknown') : step !== 'rights-to' && t('share.kept'))}
    </Alert>
  )
}

export function ShareSheet({ offer, onClose }: { offer: Offer; onClose: () => void }): ReactElement {
  const { picture, marks } = offer
  const t = useText()
  const [photo, setPhoto] = useState<{ blob: Blob; src: string }>()
  const [step, setStep] = useState<Step>('asking')
  /** The photo once the server has or may have it. */
  const [there, setThere] = useState<string>()
  useEffect(() => {
    let src: string | undefined
    let live = true
    const prepare = async () => {
      const clean = await cleanPhoto(picture)
      if (!live) return
      // asked for nothing when it cannot be sent anyway
      if (clean && uploadBody(clean, marks, anyAnswers)) {
        src = URL.createObjectURL(clean)
        setPhoto({ blob: clean, src })
      } else setStep('cannot')
    }
    prepare().catch((e: unknown) => {
      console.error(e)
      setStep('cannot')
    })
    return () => {
      live = false
      if (src !== undefined) URL.revokeObjectURL(src)
    }
  }, [picture, marks])

  const send = async (answers: Answers) => {
    const body = photo && uploadBody(photo.blob, marks, answers)
    if (!body) {
      setStep('cannot')
      return
    }
    setStep('sending')
    let id: string
    try {
      id = await sharing.add(body, {
        shots: marks.shots.length,
        name: answers.submittedBy,
        isPublic: answers.publicOk,
      })
    } catch (e) {
      console.error(e)
      setStep('notStored')
      return
    }
    const problem = await sharing.send(id)
    const kept = sharing.now().photos?.find((p) => p.id === id)
    if (problem !== 'gone' && kept && kept.open > 0) setThere(id)
    setStep(problem ?? 'sent')
  }
  const asked = step === 'asking' || step === 'sending'
  return (
    <Sheet opened title={t('share.title')} onClose={onClose}>
      <Stack gap="sm" pb="md">
        {asked && photo && (
          <Ask
            src={photo.src}
            marks={marks}
            sending={step === 'sending'}
            onSend={(answers) => void send(answers)}
            onClose={onClose}
          />
        )}
        <div data-bot-check />
        <div aria-live="polite">{step !== 'asking' && <Outcome step={step} unsure={there !== undefined} />}</div>
        {!asked && there !== undefined && <PhotoId id={there} />}
        {!asked && (
          // the button that had the focus is gone
          <Button variant="default" ref={(button) => button?.focus()} onClick={onClose}>
            {t('close')}
          </Button>
        )}
      </Stack>
    </Sheet>
  )
}
