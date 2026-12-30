/** What the form of the user's own ammunition holds. */
import type { OwnAmmunition } from '@rangefoundry/session-model'
import { type ReactElement, useState } from 'react'
import { type Amount, heldIn, quantity, useAmount } from './AmountField.tsx'
import { type Copied, copiedOf, keptOf, type Values } from './ammunition-values.ts'
import { useBatchValues } from './BatchFields.tsx'
import { useCopying } from './copying.tsx'
import { useAmmunitionUnits } from './load-text.ts'
import type { AmmunitionValues } from './product-lists.ts'

export interface FormProps {
  ammunition: OwnAmmunition | undefined
  name: string
  listed: AmmunitionValues | undefined
  /** The cartridge the lists go by while none is set. */
  likely: string | undefined
  onTyped: () => void
}

type Sizes = ReturnType<typeof useSizes>
export type SizeName = keyof Sizes

/** Each size as it is typed. */
function useSizes(first: Values) {
  const units = useAmmunitionUnits()
  return {
    bulletWeight: useAmount(first.bulletWeight, units.bulletWeight),
    bulletDiameter: useAmount(first.bulletDiameter, units.bulletDiameter),
    headSize: useAmount(first.headSize, units.headSize),
    charge: useAmount(first.charge, units.charge),
    // each keeps its number while the other is shown
    overallLength: useAmount(first.overallLength, units.overallLength),
    baseToOgive: useAmount(first.baseToOgive, units.baseToOgive),
    caseLength: useAmount(first.caseLength, units.caseLength),
  }
}

/** The sizes of `all` as `read` gives them. */
const sizesAs = (
  all: Sizes,
  read: <K extends 'mass' | 'length'>(amount: Amount) => ReturnType<typeof quantity<K>>,
) => ({
  bulletWeight: read<'mass'>(all.bulletWeight),
  bulletDiameter: read<'length'>(all.bulletDiameter),
  headSize: read<'length'>(all.headSize),
  charge: read<'mass'>(all.charge),
  overallLength: read<'length'>(all.overallLength),
  baseToOgive: read<'length'>(all.baseToOgive),
  caseLength: read<'length'>(all.caseLength),
})

const sizeNames = [
  'bulletWeight',
  'bulletDiameter',
  'headSize',
  'charge',
  'overallLength',
  'baseToOgive',
  'caseLength',
] as const satisfies readonly SizeName[]

const lengthOf = (values: Partial<Values>) => (values.baseToOgive === undefined ? 'overallLength' : 'baseToOgive')

/** The sizes a form asks for: those of its kind of ammunition, of a load with the one length it is said by. */
const askedOf = (kind: Values['kind'], lengthKey: 'overallLength' | 'baseToOgive'): readonly SizeName[] => {
  if (kind === 'load') return ['charge', lengthKey, 'bulletWeight', 'bulletDiameter', 'caseLength']
  return kind === 'pellet' ? ['bulletWeight', 'headSize'] : ['bulletWeight']
}

export interface Form {
  /** As it came. */
  first: Values
  draft: Values
  copy: (values: Partial<Copied>) => void
  /** What {@link Form.copy} may ask. */
  question: ReactElement
  /** The cartridge the lists go by. */
  listedFor: string | undefined
  change: (next: Partial<Values>) => void
  lengthKey: 'overallLength' | 'baseToOgive'
  setLengthKey: (key: 'overallLength' | 'baseToOgive') => void
  sizes: Sizes
  onSized: (key: SizeName) => () => void
  /** What is wrong is said once the user has tried to save. */
  isTried: boolean
  tryIt: () => void
  /** The field of the first one that is wrong. */
  wrong: Amount['field'] | undefined
  /** Its lot is no detail. */
  hasLotOpen: boolean
  /** Of a new load: how it was loaded this time. */
  batch: ReturnType<typeof useBatchValues> | undefined
  kept: () => Omit<OwnAmmunition, 'id'>
}

/** The form's values, first those of `ammunition`, or of a new one like `listed` or called `name`; the lot of one for `byLot` tells it from the next. */
export function useAmmunitionForm({ ammunition, name, listed, likely, onTyped }: FormProps, byLot: string): Form {
  const [first] = useState((): Values => {
    const start = ammunition ?? { name, kind: 'factory' as const, ...(listed && copiedOf(listed)) }
    return { ...start, ...ammunition?.load }
  })
  const [draft, setDraft] = useState(first)
  const [lengthKey, setLengthKey] = useState<Form['lengthKey']>(lengthOf(first))
  const sizes = useSizes(first)
  const batch = useBatchValues(undefined, undefined)
  const [isTried, setTried] = useState(false)
  const { kind } = draft
  const { copy, typed, question } = useCopying<Copied>(
    { ...draft, ...sizesAs(sizes, heldIn) },
    listed && !ammunition ? copiedOf(listed) : { kind: first.kind },
    (values) => {
      setDraft((d) => ({ ...d, ...values }))
      for (const key of sizeNames) if (key in values) sizes[key].setSize(values[key])
      if ('baseToOgive' in values || 'overallLength' in values) setLengthKey(lengthOf(values))
      onTyped()
    },
  )
  const isNewLoad = !ammunition && kind === 'load'
  const wrongSize = askedOf(kind, lengthKey).find((key) => sizes[key].error)
  const wrongBatch = isNewLoad && batch.isTouched ? batch.wrong : undefined
  return {
    first,
    draft,
    copy,
    question,
    listedFor: draft.cartridgeId ?? likely,
    change: (next) => {
      setDraft((d) => ({ ...d, ...next }))
      const { notes: _, lot: __, ...listable } = next
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the keys of a part of Copied
      typed(...(Object.keys(listable) as (keyof Copied)[]))
      onTyped()
    },
    lengthKey,
    setLengthKey: (key) => {
      setLengthKey(key)
      onTyped()
    },
    sizes,
    onSized: (key) => () => {
      typed(key)
      onTyped()
    },
    isTried,
    tryIt: () => setTried(true),
    wrong: wrongSize ? sizes[wrongSize].field : wrongBatch,
    hasLotOpen: kind === 'factory' && draft.cartridgeId === byLot,
    batch: isNewLoad ? batch : undefined,
    kept: () => ({
      ...keptOf({
        ...draft,
        ...sizesAs(sizes, (amount) => quantity(amount.size)),
        [lengthKey === 'baseToOgive' ? 'overallLength' : 'baseToOgive']: undefined,
      }),
      ...(kind === 'load' && ammunition?.batches && { batches: ammunition.batches }),
      ...(isNewLoad && batch.isTouched && { batches: [batch.kept()] }),
    }),
  }
}
