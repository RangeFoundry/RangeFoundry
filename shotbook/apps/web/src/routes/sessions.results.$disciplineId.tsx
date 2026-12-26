import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { DisciplineResultsPage } from '../Results.tsx'

export const Route = createFileRoute('/sessions/results/$disciplineId')({ component: DisciplineScreen })

function DisciplineScreen(): ReactElement {
  const { disciplineId } = Route.useParams()
  return <DisciplineResultsPage key={disciplineId} disciplineId={disciplineId} />
}
