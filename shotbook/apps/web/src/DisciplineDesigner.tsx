/** The page that makes a discipline of the user's own: its name and its stages, with its targets and its most points as they are typed. */
import { ActionIcon, Box, Button, Checkbox, Fieldset, Group, NativeSelect, Stack, Text, TextInput } from '@mantine/core'
import { type Discipline, findById, type TargetFace } from '@rangefoundry/range-catalog'
import { scoreText, TargetThumb, useText } from '@rangefoundry/range-ui'
import {
  maxNameLength,
  maxStages,
  newId,
  newSession,
  type OwnDiscipline,
  sessionsIn,
  withOwnDiscipline,
} from '@rangefoundry/session-model'
import { mostOfProgramme } from '@rangefoundry/session-stats'
import { addEnglish, enDiscipline, enFace, enWeapon } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import {
  allShots,
  bestIn,
  canCountTenths,
  type DisciplineDraft,
  disciplineFrom,
  draftOf,
  errorsOf,
  type StageDraft,
  shotsIn,
  unnamed,
} from './discipline-draft.ts'
import { Fold } from './Fold.tsx'
import { focusTitle } from './focus-title.ts'
import { useLeaving } from './leaving.ts'
import { DisciplinePicker, DistancePicker, FacePicker } from './SetupBar.tsx'
import { useSettings } from './settings.tsx'
import { Confirm, Icon } from './ui.tsx'

addEnglish(enDiscipline)
addEnglish(enFace)
addEnglish(enWeapon)

/** Its values go with no session. */
const nowhere = { session: newSession('') }

type ErrorOf = (field: string) => string | undefined

/** A button of the setup with what is wrong below it. */
function Checked({ error, children }: { error: string | undefined; children: ReactNode }): ReactElement {
  return (
    <Box data-wrong={error !== undefined || undefined}>
      {/* the button is as high as what it stands in */}
      <div>{children}</div>
      {error && (
        <Text size="sm" c="red" role="alert">
          {error}
        </Text>
      )}
    </Box>
  )
}

function StageFields(props: {
  stage: StageDraft
  /** What it is called without a name. */
  unnamed: string
  isOnly: boolean
  errorOf: ErrorOf
  onChange: (part: Partial<StageDraft>) => void
}): ReactElement {
  const { stage, isOnly, errorOf, onChange } = props
  const t = useText()
  return (
    <Stack gap="sm">
      {!isOnly && (
        <TextInput
          label={t('session.name')}
          placeholder={props.unnamed}
          value={stage.name}
          maxLength={maxNameLength}
          autoComplete="off"
          onChange={(e) => onChange({ name: e.currentTarget.value })}
        />
      )}
      <Checked error={errorOf(`face${stage.key}`)}>
        <FacePicker
          place={nowhere}
          value={stage.faceId}
          onChange={(faceId) => onChange({ faceId, ...(faceId !== stage.faceId && { eventId: undefined }) })}
        />
      </Checked>
      <Checked error={errorOf(`distance${stage.key}`)}>
        <DistancePicker
          place={nowhere}
          value={stage.distance}
          suggestion={undefined}
          onChange={(m) => onChange({ distance: m === undefined ? undefined : si<'length'>(m) })}
        />
      </Checked>
      <TextInput
        label={t('discipline.shots')}
        inputMode="numeric"
        autoComplete="off"
        value={stage.shots}
        error={errorOf(`shots${stage.key}`)}
        onChange={(e) => onChange({ shots: e.currentTarget.value })}
      />
    </Stack>
  )
}

const StageButton = ({ d, ...props }: { d: string; 'aria-label': string; disabled?: boolean; onClick: () => void }) => (
  <ActionIcon variant="default" size={44} {...props}>
    <Icon d={d} size={20} />
  </ActionIcon>
)

/** The stages in their order, each with buttons that move it and take it away. */
function Stages(props: {
  stages: readonly StageDraft[]
  errorOf: ErrorOf
  onChange: (stages: StageDraft[]) => void
}): ReactElement {
  const { stages, errorOf, onChange } = props
  const t = useText()
  const { display } = useSettings()
  const list = useRef<HTMLDivElement>(null)
  const change = (stage: StageDraft, part: Partial<StageDraft>) =>
    onChange(stages.map((s) => (s === stage ? { ...s, ...part } : s)))
  const [only] = stages
  /** The button that was pressed may be gone or off. */
  const focusStage = (i: number) =>
    setTimeout(() => {
      const stage = list.current?.querySelectorAll('fieldset')[i]
      // with one stage left it has no frame
      const at = stage ?? list.current?.querySelector('button')
      at?.focus()
    })
  const move = (from: number, to: number) => {
    onChange(stages.toSpliced(from, 1).toSpliced(to, 0, ...stages.slice(from, from + 1)))
    focusStage(to)
  }
  const add = () => {
    const last = stages.at(-1)
    onChange([
      ...stages,
      { ...last, key: Math.max(-1, ...stages.map((s) => s.key)) + 1, name: '', shots: last?.shots ?? '' },
    ])
    focusStage(stages.length)
  }
  const fieldsOf = (stage: StageDraft, i: number) => (
    <StageFields
      stage={stage}
      unnamed={unnamed(stages, i, { display, t })}
      isOnly={stages.length === 1}
      errorOf={errorOf}
      onChange={(part) => change(stage, part)}
    />
  )
  return (
    <Stack gap="sm" ref={list}>
      {stages.length === 1 && only
        ? fieldsOf(only, 0)
        : stages.map((stage, i) => {
            const n = i + 1
            return (
              <Fieldset key={stage.key} legend={t('discipline.stageN', { n })} p="sm" tabIndex={-1}>
                {fieldsOf(stage, i)}
                <Group gap="xs" mt="sm" justify="flex-end">
                  <StageButton
                    aria-label={t('discipline.stageUp', { n })}
                    d="M6 15l6-6l6 6"
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  />
                  <StageButton
                    aria-label={t('discipline.stageDown', { n })}
                    d="M6 9l6 6l6-6"
                    disabled={n === stages.length}
                    onClick={() => move(i, i + 1)}
                  />
                  <StageButton
                    aria-label={t('discipline.removeStage', { n })}
                    d="M6 6l12 12M18 6L6 18"
                    onClick={() => {
                      onChange(stages.filter((s) => s !== stage))
                      focusStage(Math.max(i - 1, 0))
                    }}
                  />
                </Group>
              </Fieldset>
            )
          })}
      <Button className="words-wrap" variant="default" onClick={add} disabled={stages.length >= maxStages}>
        {t('discipline.addStage')}
      </Button>
    </Stack>
  )
}

/** What few disciplines have: tenths, best shots, and a stage that counts for another one too. */
function More(props: {
  id: string | undefined
  draft: DisciplineDraft
  faces: readonly TargetFace[]
  errorOf: ErrorOf
  onChange: (part: Partial<DisciplineDraft>) => void
}): ReactElement {
  const { id, draft, faces, errorOf, onChange } = props
  const { stages, tenths, best, alsoId, alsoKey } = draft
  const t = useText()
  const [isSet] = useState(tenths || best !== '' || alsoId !== undefined)
  const { display } = useSettings()
  const canTenths = canCountTenths(stages, faces)
  return (
    <Fold head={t('discipline.more')} open={isSet || errorOf('best') !== undefined || errorOf('also') !== undefined}>
      <Stack gap="sm">
        <Checkbox
          label={t('discipline.inTenths')}
          description={canTenths ? undefined : t('discipline.noTenths')}
          checked={tenths && canTenths}
          disabled={!canTenths}
          onChange={(e) => onChange({ tenths: e.currentTarget.checked })}
        />
        <TextInput
          label={t('discipline.best')}
          description={t('discipline.bestNote')}
          inputWrapperOrder={['label', 'input', 'description', 'error']}
          inputMode="numeric"
          autoComplete="off"
          value={best}
          error={errorOf('best')}
          onChange={(e) => onChange({ best: e.currentTarget.value })}
        />
        <Checked error={errorOf('also')}>
          <DisciplinePicker
            place={nowhere}
            label={t('discipline.also')}
            empty={t('weapon.optional')}
            without={id}
            value={alsoId}
            onChange={(next) => onChange({ alsoId: next })}
          />
        </Checked>
        {alsoId !== undefined && stages.length > 1 && (
          <NativeSelect
            label={t('discipline.alsoStage')}
            data={stages.map((s, i) => ({
              value: String(s.key),
              label: s.name.trim() || unnamed(stages, i, { display, t }),
            }))}
            value={String(alsoKey)}
            onChange={(e) => onChange({ alsoKey: Number(e.currentTarget.value) })}
          />
        )}
      </Stack>
    </Fold>
  )
}

/** The targets of the stages, and all shots with the most they can score; nothing before a target is chosen. */
export function Preview({ draft, faces }: { draft: DisciplineDraft; faces: readonly TargetFace[] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { stages } = draft
  const targets = stages.flatMap((s) => {
    const face = findById(faces, s.faceId ?? '')
    return face ? [{ key: s.key, face }] : []
  })
  const inTenths = draft.tenths && canCountTenths(stages, faces)
  const n = allShots(stages)
  const most = mostOfProgramme(
    stages.map((s) => ({ faceId: s.faceId ?? '', shots: shotsIn(s) })),
    faces,
    inTenths,
    bestIn(draft),
  )
  const shots = n === undefined ? undefined : t('count.shots', { n })
  const sum =
    n !== undefined && most !== undefined
      ? t('discipline.sum', { n, rings: scoreText(most, display, inTenths) })
      : shots
  return (
    <div className="discipline-preview">
      <Group gap="xs" justify="center">
        {targets.map(({ key, face }) => (
          <TargetThumb key={key} face={face} shots={[]} />
        ))}
      </Group>
      <Text role="status" ta="center" fw={700} mt="xs">
        {targets.length > 0 && sum}
      </Text>
    </div>
  )
}

/** The name of a copy, no longer than a name may be; a character of several parts, such as an emoji, stays whole. */
function copyName(name: string, t: ReturnType<typeof useText>): string {
  const room = maxNameLength - t('discipline.copyName', { name: '' }).length
  const cut = new Intl.Segmenter().segment(name).containing(room)?.index
  return t('discipline.copyName', { name: name.slice(0, cut).trimEnd() })
}

/** Makes a discipline, from `start` or from nothing, or changes the one with `id`. */
export function DisciplineDesigner(props: {
  id?: string | undefined
  start: Discipline | undefined
  disciplines: readonly Discipline[]
  faces: readonly TargetFace[]
}): ReactElement {
  const { id, start, disciplines, faces } = props
  const t = useText()
  const { display } = useSettings()
  const { file, update } = useBook()
  const navigate = useNavigate()
  const from = { disciplines, faces, display, t }
  const [draft, setDraft] = useState(() => {
    const first = draftOf(start, from)
    return start && id === undefined ? { ...first, name: copyName(start.name, t) } : first
  })
  const [typed, setTyped] = useState(false)
  // a field left empty is no error before the user is done
  const [tried, setTried] = useState(false)
  const saved = useRef(false)
  const form = useRef<HTMLDivElement>(null)
  const { leave, stay } = useLeaving(typed, () => !saved.current)
  const errors = errorsOf(draft, from)
  const isFilled = (field: string) =>
    field === 'also' || field === 'best' || draft.stages.some((s) => field === `shots${s.key}` && s.shots.trim() !== '')
  const errorOf: ErrorOf = (field) => (tried || isFilled(field) ? errors[field] : undefined)
  const change = (part: Partial<DisciplineDraft>) => {
    setDraft((now) => ({ ...now, ...part }))
    setTyped(true)
  }
  const save = () => {
    if (Object.values(errors).some(Boolean)) {
      setTried(true)
      const wrong = '[aria-invalid="true"], [data-wrong] button'
      // once the errors are drawn
      setTimeout(() => form.current?.querySelector<HTMLElement>(wrong)?.focus())
      return
    }
    saved.current = true
    const next: OwnDiscipline = disciplineFrom(draft, id ?? newId(), from)
    const done = { text: t('discipline.changed'), action: t('undo.discipline'), focus: focusTitle }
    update((f) => withOwnDiscipline(f, next), id === undefined ? undefined : done)
    void navigate({ to: '/library/disciplines/$disciplineId', params: { disciplineId: next.id }, replace: true })
  }
  const uses = id === undefined ? 0 : sessionsIn(file, id).length
  return (
    <div className="discipline-form" ref={form}>
      <Stack gap="sm" className="discipline-fields">
        {id === undefined && start && <Text size="sm">{t('discipline.copied', { name: start.name })}</Text>}
        <TextInput
          label={t('session.name')}
          value={draft.name}
          maxLength={maxNameLength}
          autoComplete="off"
          error={errorOf('name')}
          onChange={(e) => change({ name: e.currentTarget.value })}
        />
        <Stages stages={draft.stages} errorOf={errorOf} onChange={(stages) => change({ stages })} />
        <More id={id} draft={draft} faces={faces} errorOf={errorOf} onChange={change} />
      </Stack>
      <Preview draft={draft} faces={faces} />
      <Stack gap="sm" className="discipline-fields">
        {uses > 0 && <Text>{t('discipline.uses', { n: uses })}</Text>}
        <Button className="words-wrap" onClick={save}>
          {t('discipline.save')}
        </Button>
      </Stack>
      <Confirm
        opened={leave !== undefined}
        title={t('face.discard.title')}
        text={t('discipline.discard')}
        action={t('velocities.discard.action')}
        onConfirm={() => leave?.()}
        onClose={stay}
      />
    </div>
  )
}
