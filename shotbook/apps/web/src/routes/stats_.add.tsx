import { createFileRoute } from '@tanstack/react-router'
import { AddLater } from '../AddLater.tsx'

export const Route = createFileRoute('/stats_/add')({ component: AddLater })
