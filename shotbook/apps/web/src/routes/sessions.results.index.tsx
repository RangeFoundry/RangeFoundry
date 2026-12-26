import { createFileRoute } from '@tanstack/react-router'
import { ResultsPage } from '../Results.tsx'

export const Route = createFileRoute('/sessions/results/')({ component: ResultsPage })
