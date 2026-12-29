import { createFileRoute, redirect } from '@tanstack/react-router'
import { ResultsPage } from '../Results.tsx'

/** The results over all disciplines; those of one, `id` or `id~choice`, stand on its own page. */
export const Route = createFileRoute('/sessions/results/{-$disciplineId}')({
  component: ResultsPage,
  beforeLoad: ({ params }) => {
    const [disciplineId, choice] = params.disciplineId?.split('~') ?? []
    if (disciplineId === undefined) return
    throw redirect({
      to: '/library/disciplines/$disciplineId',
      params: { disciplineId },
      search: choice === undefined ? {} : { choice: Number(choice) },
      replace: true,
    })
  },
})
