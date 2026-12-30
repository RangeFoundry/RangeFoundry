/** The fields of an own load: first what everyone notes, then the rest in parts that are folded away. */
import { NativeSelect, Textarea, TextInput } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'
import { AmountField, quantity } from './AmountField.tsx'
import type { Form, SizeName } from './ammunition-form.ts'
import { BatchFields } from './BatchFields.tsx'
import { useSizeText } from './load-text.ts'
import { PartFold, saysOf } from './PartFold.tsx'
import { BulletField, CaseField, PowderField, PrimerField } from './SuggestField.tsx'

export function TextField(props: {
  of: Form
  name: 'bullet' | 'bulletForm' | 'crimp' | 'neckTension' | 'lot'
  about?: string
}): ReactElement {
  const { of, name, about } = props
  const t = useText()
  return (
    <TextInput
      label={t(`ammunition.${name}`)}
      placeholder={t('weapon.optional')}
      description={about}
      inputWrapperOrder={['label', 'input', 'description']}
      autoComplete="off"
      value={of.draft[name] ?? ''}
      onChange={(e) => of.change({ [name]: e.currentTarget.value })}
    />
  )
}

export function SizeField({ of, name, label }: { of: Form; name: SizeName; label?: string }): ReactElement {
  const t = useText()
  return (
    <AmountField
      of={of.sizes[name]}
      label={label ?? t(`ammunition.${name}`)}
      isTried={of.isTried}
      onTyped={of.onSized(name)}
    />
  )
}

export function NoteField({ of }: { of: Form }): ReactElement {
  const t = useText()
  return (
    <Textarea
      label={t('weapon.notes')}
      size="md"
      autosize
      minRows={1}
      value={of.draft.notes ?? ''}
      onChange={(e) => of.change({ notes: e.currentTarget.value })}
    />
  )
}

/** The bullet; one of the list brings its weight, its diameter and its shape along, which go again with another name. */
function Bullet({ of }: { of: Form }): ReactElement {
  const t = useText()
  const { draft, change, copy, sizes } = of
  return (
    <BulletField
      label={t('ammunition.bullet')}
      value={draft.bullet ?? ''}
      cartridgeId={of.listedFor}
      onChange={(bullet) => change({ bullet })}
      onPick={({ weight, diameter, form }) =>
        copy({ bulletWeight: weight, bulletDiameter: quantity(diameter), bulletForm: form })
      }
      // those the user entered stay
      onTyped={() => {
        if ([sizes.bulletWeight.size, sizes.bulletDiameter.size, draft.bulletForm].some((x) => x !== undefined))
          copy({ bulletWeight: undefined, bulletDiameter: undefined, bulletForm: undefined })
      }}
    />
  )
}

/** The folded parts of a load, each with what is in it, or with the names of its fields. */
function LoadParts({ of }: { of: Form }): ReactElement {
  const t = useText()
  const sizeText = useSizeText()
  const { draft, change, sizes, isTried, batch } = of
  const sizeOf = (key: SizeName) => sizeText(key, sizes[key].size)
  const isWrong = (...keys: SizeName[]) => isTried && keys.some((key) => sizes[key].error)
  return (
    <>
      <PartFold
        title={t('ammunition.part.bullet')}
        says={saysOf(
          [sizeOf('bulletWeight'), sizeOf('bulletDiameter'), draft.bulletForm],
          [t('ammunition.bulletWeight'), t('ammunition.bulletDiameter'), t('ammunition.bulletForm')],
        )}
        open={isWrong('bulletWeight', 'bulletDiameter')}
      >
        <SizeField of={of} name="bulletWeight" />
        <SizeField of={of} name="bulletDiameter" />
        <TextField of={of} name="bulletForm" />
      </PartFold>
      <PartFold
        title={t('ammunition.part.case')}
        says={saysOf(
          [draft.case, draft.primer, sizeOf('caseLength'), draft.crimp, draft.neckTension],
          [t('ammunition.case'), t('ammunition.primer'), t('ammunition.caseLength')],
        )}
        open={isWrong('caseLength')}
      >
        <CaseField
          label={t('ammunition.case')}
          value={draft.case ?? ''}
          cartridgeId={of.listedFor}
          onChange={(brass) => change({ case: brass })}
        />
        <PrimerField
          label={t('ammunition.primer')}
          value={draft.primer ?? ''}
          onChange={(primer) => change({ primer })}
        />
        <SizeField of={of} name="caseLength" />
        <TextField of={of} name="crimp" />
        <TextField of={of} name="neckTension" />
      </PartFold>
      {batch && (
        <PartFold
          title={t('ammunition.part.batch')}
          says={batch.isTouched ? batch.draft.lot : t('ammunition.part.batch.empty')}
          open={isTried && batch.isTouched && batch.wrong !== undefined}
          // its name and day are filled in: who sees them and leaves them means them
          onOpen={batch.touch}
        >
          <BatchFields
            of={batch}
            parts={{ powderLot: draft.powder, bulletLot: draft.bullet, primerLot: draft.primer }}
            isTried={isTried}
            folds={false}
          />
        </PartFold>
      )}
      {of.first.lot !== undefined && <TextField of={of} name="lot" about={t('batch.old')} />}
      <PartFold title={t('weapon.notes')} says={draft.notes}>
        <NoteField of={of} />
      </PartFold>
    </>
  )
}

/** The bullet, the powder with its charge, and the one length, measured as the user chooses; then the parts. */
export function LoadFields({ of }: { of: Form }): ReactElement {
  const t = useText()
  const { draft, change, lengthKey, setLengthKey } = of
  return (
    <>
      <Bullet of={of} />
      <PowderField
        label={t('ammunition.powder')}
        value={draft.powder ?? ''}
        onChange={(powder) => change({ powder })}
      />
      <SizeField of={of} name="charge" />
      <NativeSelect
        label={t('ammunition.length')}
        data={[
          { value: 'overallLength', label: t('ammunition.overallLength') },
          { value: 'baseToOgive', label: t('ammunition.baseToOgive') },
        ]}
        value={lengthKey}
        onChange={(e) => setLengthKey(e.currentTarget.value === 'baseToOgive' ? 'baseToOgive' : 'overallLength')}
      />
      <SizeField key={lengthKey} of={of} name={lengthKey} />
      <LoadParts of={of} />
    </>
  )
}
