import { createFileRoute } from '@tanstack/react-router'
import { Statistics } from '../Statistics.tsx'

export const Route = createFileRoute('/stats')({ component: Statistics })
