import type { Cartridge } from '@rangefoundry/range-catalog'
import { type Drawn, type Figure, figureModel, screenEm, screenWidth } from '@rangefoundry/svg-drawings/cartridge'
import { type ReactElement, useMemo } from 'react'
import type { Display } from './format.ts'
import { TechnicalDrawing } from './TechnicalDrawing.tsx'
import { useText } from './text.ts'

/** The cartridge of a figure; the catalogue holds no chamber. */
const cartridgeOf = (f: Figure): Drawn => f.drawn.filter((d) => d.side === 'cartridge')

/** The technical drawing of a cartridge with its dimensions; the figures of a shotshell sold in several lengths share one scale. */
export function CartridgeDrawing(props: {
  name: string
  figures: readonly Figure[]
  /** The one of `figures` to show. */
  figure: Figure
  display: Display
  marked?: string | undefined
  onMark?: ((symbol: string) => void) | undefined
}): ReactElement {
  const t = useText()
  const { name, figures, figure, display, marked, onMark } = props
  const unit = display.units.length.symbol === 'in' ? 'in' : 'mm'
  const { model, tallest } = useMemo(() => {
    const all = figures.map(cartridgeOf)
    const em = screenEm(all, unit)
    const across = Math.max(...all.map((d) => screenWidth(d, em, unit)))
    const models = all.map((d) => figureModel(d, 'screen', em, across, [], false, unit))
    const shown = models[figures.indexOf(figure)] ?? figureModel(cartridgeOf(figure), 'screen', em, across)
    return { model: shown, tallest: Math.max(...models.map((m) => m.frame[3])) }
  }, [figures, figure, unit])
  return (
    <TechnicalDrawing
      title={t('cartridge.sideView', { name })}
      model={model}
      tallest={tallest}
      language={display.language}
      marked={marked}
      onMark={onMark}
    />
  )
}

/** The half widths of a case and their heights over the head: with its shoulder and neck where the sheet gives them all, else `body` wide all the way. */
function caseSteps(values: Partial<Record<string, number>>, body: number, length: number): [number, number][] {
  const { P2, L1, L2, H1, H2 } = values
  const neck: [number, number][] =
    P2 && L1 && L2 && H1 && H2
      ? [
          [P2 / 2, L1],
          [H1 / 2, L2],
          [H2 / 2, length],
        ]
      : [[body / 2, length]]
  return [[body / 2, 0], ...neck]
}

/** Case and bullet as plain dashed shapes, upright and in true proportions, of a cartridge whose sheet gives too little for the drawing; nothing without a case length and a diameter. */
export function SimpleOutline({ cartridge }: { cartridge: Cartridge }): ReactElement | null {
  const t = useText()
  const { caseLength, bulletDiameter, overallLength = caseLength, sheet } = cartridge
  const body = sheet?.values['P1'] ?? bulletDiameter?.value
  if (!caseLength || !bulletDiameter || !overallLength || body === undefined) return null
  const [total, nose] = [overallLength.value, overallLength.value - caseLength.value]
  const [r, width] = [bulletDiameter.value / 2, Math.max(body, bulletDiameter.value) + 2]
  const steps = caseSteps(sheet?.values ?? {}, body, caseLength.value)
  const sides = [...steps, ...steps.toReversed().map(([x, y]) => [-x, y] as const)]
  const line = { stroke: 'currentColor', strokeWidth: 0.24, strokeDasharray: '1 0.6', fill: 'none' }
  return (
    <svg
      role="img"
      aria-label={t('cartridge.sideView', { name: cartridge.name })}
      viewBox={`${-width / 2} -1 ${width} ${total + 2}`}
      style={{ display: 'block', margin: '0 auto', height: `min(60svh, ${8 * (total + 2)}px)` }}
    >
      <path d={`M${sides.map(([x, y]) => `${x} ${total - y}`).join('L')}Z`} {...line} />
      {nose > 0 && <path d={`M${-r} ${nose}Q${-r} ${nose / 3} 0 0Q${r} ${nose / 3} ${r} ${nose}`} {...line} />}
    </svg>
  )
}
