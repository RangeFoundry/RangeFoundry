import { UnstyledButton } from '@mantine/core'
import { type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode, useRef, useState } from 'react'
import type { RingCount } from './format.ts'
import { goneTo, isBrowserKey } from './keys.ts'
import { useText } from './text.ts'

interface RingBarsProps {
  of: readonly RingCount[]
  /** What they are, for a screen reader; without buttons all that it reads. */
  label: string
  /** The name of the ring whose shots are lit. */
  lit?: string | undefined
  /** With it each ring with a hole on the target is a button. */
  onLight?: (name: string | undefined) => void
}

const partOf = (part: number): CSSProperties & { '--part': number } => ({ '--part': part })

/** How many shots scored each ring, as a bar over it. Tab goes to one of them, the arrows, Home and End to the others. */
export function RingBars({ of, label, lit, onLight }: RingBarsProps): ReactElement {
  const t = useText()
  const [last, setLast] = useState<string>()
  const row = useRef<HTMLDivElement>(null)
  const most = Math.max(...of.map((ring) => ring.n))
  const hit = of.filter((ring) => ring.holes > 0)
  const stop = hit.find((ring) => ring.name === last) ?? hit[0]
  const keys = (e: KeyboardEvent, i: number) => {
    const to = isBrowserKey(e) ? undefined : goneTo(e.key, i)
    if (to === undefined) return
    e.preventDefault()
    const buttons = [...(row.current?.querySelectorAll('button') ?? [])]
    buttons[Math.min(Math.max(to, 0), buttons.length - 1)]?.focus()
  }
  // from the foot up, in the order of the spoken name
  const inside = ({ name, x, n }: RingCount): ReactNode => (
    <>
      <span>{x ? 'X' : name}</span> <span className="ring-bar" style={partOf(n / most)} />
      <span>{n}</span>
    </>
  )
  return (
    <div
      ref={row}
      className="ring-bars"
      role={onLight ? 'group' : 'img'}
      aria-label={label}
      data-some-lit={lit === undefined ? undefined : true}
    >
      {of.map((ring) =>
        onLight && ring.holes > 0 ? (
          <UnstyledButton
            key={ring.name}
            aria-pressed={ring.name === lit}
            aria-label={t('bars.name', { ring: ring.name, shots: t('count.shots', { n: ring.n }) })}
            tabIndex={ring === stop ? 0 : -1}
            onFocus={() => setLast(ring.name)}
            onKeyDown={(e) => keys(e, hit.indexOf(ring))}
            onClick={() => onLight(ring.name === lit ? undefined : ring.name)}
          >
            {inside(ring)}
          </UnstyledButton>
        ) : (
          <div key={ring.name}>{inside(ring)}</div>
        ),
      )}
    </div>
  )
}
