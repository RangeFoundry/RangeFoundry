/** What a form asks of one time a load was loaded. */
import { Autocomplete, Checkbox, TextInput } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { useText } from '@rangefoundry/range-ui'
import {
  type Batch,
  isLotTaken,
  maxNameLength,
  newestBatches,
  type OwnAmmunition,
  plainText,
  type ShotbookFile,
  today,
} from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import { CountField, useCount } from './CountField.tsx'
import { DateField } from './DateField.tsx'
import { PartFold } from './PartFold.tsx'
import { useSettings } from './settings.tsx'

const partLots = ['powderLot', 'bulletLot', 'primerLot'] as const
const labels = { powderLot: 'batch.powder', bulletLot: 'batch.bullet', primerLot: 'batch.primer' } as const

/** What a load is made of: lots of the same parts are offered again. */
type Parts = Readonly<Record<(typeof partLots)[number], string | undefined>>

export const partsOf = ({ bullet, load }: Pick<OwnAmmunition, 'bullet' | 'load'>): Parts => ({
  powderLot: load?.powder,
  bulletLot: bullet,
  primerLot: load?.primer,
})

/** The lots noted so far of the same powder, bullet or primer, those of the newest batch first. */
function lotsOfParts({ ammunition = [] }: ShotbookFile, parts: Parts) {
  const of = (key: (typeof partLots)[number]) => {
    const same = ammunition.filter((a) => plainText(partsOf(a)[key]) === plainText(parts[key]))
    return [...new Set(newestBatches({ batches: same.flatMap((a) => a.batches ?? []) }).flatMap((b) => b[key] ?? []))]
  }
  return { powderLot: of('powderLot'), bulletLot: of('bulletLot'), primerLot: of('primerLot') }
}

/** "Loaded 4 times · annealed". */
export const casesText = ({ caseFirings, annealed }: Pick<Batch, 'caseFirings' | 'annealed'>, t: Translate): string =>
  [caseFirings !== undefined && t('batch.firings', { n: caseFirings }), annealed && t('batch.annealed')]
    .filter((x) => typeof x === 'string')
    // "4. Mal geladen" is one thing too
    .map((text) => text.replaceAll(' ', '\u00a0'))
    .join(' · ')

/** The values of the form, first those of `batch`, or of one loaded today, called so. */
export function useBatchValues(of: OwnAmmunition | undefined, batch: Batch | undefined) {
  const t = useText()
  const { language } = useSettings().display
  // as it was then: once this one is saved, its name is taken while the sheet closes
  const [ammunition] = useState(of)
  const [first] = useState((): Batch => {
    if (batch) return batch
    const day = dayText(today(), language, 'short')
    const names = [day, ...Array.from({ length: 99 }, (_, i) => `${day} (${i + 2})`)]
    const lot = names.find((name) => !ammunition || !isLotTaken(ammunition, name)) ?? day
    return { lot, loadedOn: today() }
  })
  const [draft, setDraft] = useState(first)
  const [isTouched, setTouched] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const loaded = useCount(first.loaded)
  const firings = useCount(first.caseFirings)
  const lot = draft.lot.trim()
  const isTaken = ammunition !== undefined && isLotTaken(ammunition, lot, batch?.lot)
  const nameError = isTaken ? t('batch.taken') : t('field.missing')
  const isNamed = lot !== '' && !isTaken
  const touch = () => setTouched(true)
  return {
    draft,
    set: (next: Partial<Batch>) => {
      setDraft((d) => ({ ...d, ...next }))
      touch()
    },
    setAnnealed: (is: boolean) => {
      setDraft(({ annealed: _, ...d }) => (is ? { ...d, annealed: true } : d))
      touch()
    },
    touch,
    isTouched,
    field,
    loaded,
    firings,
    nameError: isNamed ? undefined : nameError,
    /** The first field that is wrong. */
    wrong: isNamed ? [loaded, firings].find((c) => c.error)?.field : field,
    kept: (): Batch => {
      const text = (key: (typeof partLots)[number]) => draft[key]?.trim()
      const said = partLots.flatMap((key) => (text(key) ? [[key, text(key)]] : []))
      return {
        lot,
        ...(draft.loadedOn && { loadedOn: draft.loadedOn }),
        ...(loaded.n !== undefined && { loaded: loaded.n }),
        ...Object.fromEntries(said),
        ...(firings.n !== undefined && { caseFirings: firings.n }),
        ...(draft.annealed && { annealed: true }),
      }
    },
  }
}

type BatchValues = ReturnType<typeof useBatchValues>

/** `folds`: the cases are folded away, where the fields are not themselves. */
export function BatchFields(props: { of: BatchValues; parts: Parts; isTried: boolean; folds: boolean }): ReactElement {
  const { of, parts, isTried, folds } = props
  const { draft, set, setAnnealed, touch, loaded, firings } = of
  const t = useText()
  const { file } = useBook()
  const known = lotsOfParts(file, parts)
  const cases = (
    <>
      <CountField of={firings} label={t('batch.firings.ask')} isTried={isTried} onTyped={touch} />
      <Checkbox
        size="md"
        label={t('batch.annealed')}
        checked={draft.annealed ?? false}
        onChange={(e) => {
          setAnnealed(e.currentTarget.checked)
        }}
      />
    </>
  )
  return (
    <>
      <TextInput
        ref={of.field}
        label={t('batch.name')}
        maxLength={maxNameLength}
        autoComplete="off"
        value={draft.lot}
        error={(isTried || of.nameError === t('batch.taken')) && of.nameError}
        onChange={(e) => set({ lot: e.currentTarget.value })}
      />
      <DateField label={t('batch.loadedOn')} value={draft.loadedOn} onChange={(loadedOn) => set({ loadedOn })} />
      <CountField of={loaded} label={t('batch.loaded')} isTried={isTried} onTyped={touch} />
      {partLots.map((key) => (
        <Autocomplete
          key={key}
          label={t(labels[key])}
          placeholder={t('weapon.optional')}
          autoComplete="off"
          value={draft[key] ?? ''}
          data={known[key].filter((lot) => lot !== draft[key])}
          // placed on the page it would widen it on a phone, and all of the app with it
          comboboxProps={{ floatingStrategy: 'fixed' }}
          onChange={(lot) => set({ [key]: lot })}
        />
      ))}
      {folds ? (
        <PartFold
          title={t('batch.cases')}
          says={
            casesText(
              { ...(firings.n !== undefined && { caseFirings: firings.n }), ...(draft.annealed && { annealed: true }) },
              t,
            ) || [t('batch.firings.ask'), t('batch.annealed')].join(', ')
          }
          open={isTried && firings.error !== undefined}
        >
          {cases}
        </PartFold>
      ) : (
        cases
      )}
    </>
  )
}
