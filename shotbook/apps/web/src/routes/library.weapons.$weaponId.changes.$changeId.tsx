/** What the results say of one change of a weapon; on a wide screen beside the page of the weapon. */
import { weaponOf } from '@rangefoundry/session-model'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { BeforeAfter } from '../BeforeAfter.tsx'
import { useBook } from '../book.tsx'
import { useBeside } from '../layout.ts'

export const Route = createFileRoute('/library/weapons/$weaponId/changes/$changeId')({ component: ChangeScreen })

function ChangeScreen(): ReactElement | null {
  const { weaponId, changeId } = Route.useParams()
  const { file } = useBook()
  const isBeside = useBeside()
  const navigate = Route.useNavigate()
  const weapon = weaponOf(file, { weaponId })
  // the page of the weapon says that there is none
  if (!weapon) return null
  return (
    <BeforeAfter
      // the focus goes to the title of each
      key={changeId}
      {...{ weapon, changeId, isBeside }}
      onDeleted={() =>
        void navigate({ to: '/library/weapons/$weaponId', params: { weaponId }, search: true, state: true })
      }
    />
  )
}
