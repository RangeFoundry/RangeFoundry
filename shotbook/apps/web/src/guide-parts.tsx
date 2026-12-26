/** What the list of the guides and a guide share. */
import { Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type GuideId, guides, type TextPart } from '@rangefoundry/shotbook-guides'
import { Link } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import './guide.css'
import { type DrawingName, Drawn } from './guide-pictures.tsx'

/** The drawing that stands for a guide in the list. */
const covers = {
  first: 'spread',
  photo: 'marked',
  velocities: 'evenness',
  numbers: 'radius',
  compare: 'compared',
  score: 'touch',
  data: 'transfer',
} as const satisfies Record<GuideId, DrawingName>

/** A text of a guide, with its bold words and those of the app. */
export function Words({ parts }: { parts: readonly TextPart[] }): ReactElement[] {
  const t = useText()
  return parts.map(({ kind, text }, i) => {
    const key = `${i} ${text}`
    if (kind === 'plain') return <span key={key}>{text}</span>
    return (
      <b key={key} {...(kind === 'app' && { lang: t.language, className: 'guide-word' })}>
        {text}
      </b>
    )
  })
}

/** The guide `id` as a card to tap: its picture, its title and what the reader has at the end. */
export function GuideCard({ id }: { id: GuideId }): ReactElement {
  const t = useText()
  return (
    <Link className="guide-card session-card" to="/guide/$guide" params={{ guide: id }}>
      <Drawn name={covers[id]} square />
      <span>
        <Text component="span" display="block" fw={700} lh={1.3}>
          {t(`guide.title.${id}`)}
        </Text>
        <Text component="span" display="block" size="sm" mt={4} lh={1.4}>
          {guides[t.language].guides[id].result}
        </Text>
      </span>
    </Link>
  )
}
