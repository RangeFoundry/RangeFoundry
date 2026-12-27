import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { DisciplineResultsPage, ResultsPage } from '../Results.tsx'

export const Route = createFileRoute('/sessions/results/{-$disciplineId}')({ component: ResultsScreen })

/** The results of one discipline, or without one the overview. */
function ResultsScreen(): ReactElement {
  const { disciplineId } = Route.useParams()
  return disciplineId === undefined ? (
    <ResultsPage />
  ) : (
    <DisciplineResultsPage key={disciplineId} disciplineId={disciplineId} />
  )
}
