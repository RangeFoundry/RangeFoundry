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
    if (hasSeveral(next)) setVariant(next)
    else onDone(copiedGun(gun, next))
  }
  if (!variant) {
    const barrels = gun.variants.map((v, i): Answer => {
      const names = v.cartridgeIds?.map(nameOf).join(', ')
      const length = v.barrelLength === undefined ? undefined : barrelText(v.barrelLength, display)
      return { key: String(i), text: length ?? names, detail: length && names, onPick: () => take(v) }
    })
    const other = { key: 'other', text: t('gun.notListed'), onPick: () => take(anyVariant(gun)) }
    return <Step key="barrel" gun={gun} question={t('gun.whichBarrel')} answers={[...barrels, other]} />
  }
  const inEach = (variant.cartridgeIds ?? []).map(
    (id): Answer => ({ key: id, text: nameOf(id), onPick: () => onDone(copiedGun(gun, variant, id)) }),
  )
  const other = { key: 'other', text: t('gun.notListed'), onPick: () => onDone(copiedGun(gun, variant)) }
  return <Step key="cartridge" gun={gun} question={t('gun.whichCartridge')} answers={[...inEach, other]} />
}
