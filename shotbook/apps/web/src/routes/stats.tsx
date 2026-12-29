import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { Statistics } from '../Statistics.tsx'
import { readStats } from '../stats-address.ts'

export const Route = createFileRoute('/stats')({ component: StatsScreen, validateSearch: readStats })

function StatsScreen(): ReactElement {
  const navigate = Route.useNavigate()
  return (
    <Statistics
      address={Route.useSearch()}
      onChange={(search) => void navigate({ search, replace: true, resetScroll: false })}
    />
  )
}
