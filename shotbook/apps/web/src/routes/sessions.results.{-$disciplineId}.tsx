import { createFileRoute, redirect } from '@tanstack/react-router'

/** Where the results stood before: over all disciplines, now the statistics, and of one, `id` or `id~choice`, now on its own page. */
export const Route = createFileRoute('/sessions/results/{-$disciplineId}')({
  beforeLoad: ({ params }) => {
    const [disciplineId, choice] = params.disciplineId?.split('~') ?? []
    if (disciplineId === undefined) throw redirect({ to: '/stats', replace: true })
    throw redirect({
      to: '/library/disciplines/$disciplineId',
      params: { disciplineId },
      search: Number(choice) > 0 ? { choice: Number(choice) } : {},
      replace: true,
    })
  },
})
