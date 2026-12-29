/** What a gun of the list leaves open, asked before it is copied: its barrel, then its cartridge. */
import { Button, Stack, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { dropSecond, tapOf, useText } from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { useCartridges } from './catalog.ts'
import {
  anyVariant,
  barrelText,
  type CopiedGun,
  copiedGun,
  type GunVariant,
  hasSeveral,
  type ListedGun,
  onlyVariant,
} from './listed-guns.ts'
import { useSettings } from './settings.tsx'

interface Answer {
  key: string
  text: ReactNode
  detail?: string | undefined
  onPick: () => void
}

/** One question with its answers below each other; the first one has the focus. */
function Step({ gun, question, answers }: { gun: ListedGun; question: string; answers: Answer[] }): ReactElement {
  const label = useId()
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => list.current?.querySelector('button')?.focus(), [])
  return (
    <Stack ref={list} role="group" aria-labelledby={label} gap="xs" pb="md">
      <Text id={label}>
        <b>{gun.name}</b>
        <br />
        {question}
      </Text>
      {answers.map(({ key, text, detail, onPick }, i) => (
        <Button
          key={key}
          // a sheet that opens with it gives the focus itself
          data-autofocus={i === 0 || undefined}
          className="words-wrap"
          variant="default"
          justify="flex-start"
          ta="start"
          onClick={(e) => {
            // the next question has its answers in the same place
            dropSecond(tapOf(e))
            onPick()
          }}
        >
          <span>
            {text}
            {detail && (
              <Text component="span" display="block" size="sm" c="dimmed">
                {detail}
              </Text>
            )}
          </span>
        </Button>
      ))}
    </Stack>
  )
}

export function GunQuestions({ gun, onDone }: { gun: ListedGun; onDone: (values: CopiedGun) => void }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const [variant, setVariant] = useState(() => onlyVariant(gun))
  const nameOf = (id: string) => findById(cartridges ?? [], id)?.name ?? id
  const take = (next: GunVariant) => {
    // one whose cartridge is not known may be any of the gun, and is asked also where the list knows only one
    const known = { ...anyVariant(gun), ...next }
    if (hasSeveral(known) || (!next.cartridgeIds && known.cartridgeIds?.length)) setVariant(known)
    else onDone(copiedGun(gun, known, display))
  }
  if (!variant) {
    const barrels = gun.variants.flatMap((v): Answer[] => {
      if (v.barrelLength === undefined) return []
      const text = barrelText(v.barrelLength, display)
      return [
        { key: String(v.barrelLength), text, detail: v.cartridgeIds?.map(nameOf).join(', '), onPick: () => take(v) },
      ]
    })
    const other = { key: 'other', text: t('gun.notListed'), onPick: () => take({}) }
    return <Step key="barrel" gun={gun} question={t('gun.whichBarrel')} answers={[...barrels, other]} />
  }
  const inEach = (variant.cartridgeIds ?? []).map(
    (id): Answer => ({ key: id, text: nameOf(id), onPick: () => onDone(copiedGun(gun, variant, display, id)) }),
  )
  const other = {
    key: 'other',
    text: t('gun.notListed'),
    onPick: () => onDone(copiedGun(gun, { ...variant, cartridgeIds: [] }, display)),
  }
  return <Step key="cartridge" gun={gun} question={t('gun.whichCartridge')} answers={[...inEach, other]} />
}
