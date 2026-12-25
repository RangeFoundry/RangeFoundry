import { createFileRoute } from '@tanstack/react-router'
import { Licenses } from '../Licenses.tsx'

export const Route = createFileRoute('/licenses')({ component: Licenses })
