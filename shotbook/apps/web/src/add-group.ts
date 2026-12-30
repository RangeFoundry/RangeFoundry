/** A group whose shots do not come from a photo. */
import { useText } from '@rangefoundry/range-ui'
import {
  newGroup,
  newId,
  nextDiscipline,
  placeOf,
  type Session,
  withSession,
  withSetup,
} from '@rangefoundry/session-model'
import { useNavigate } from '@tanstack/react-router'
import { useBook } from './book.tsx'
import { useDisciplines } from './catalog.ts'

/** Adds a group to `session` and goes to it. */
export function useAddGroup({ id: sessionId, groups }: Session): () => void {
  const t = useText()
  const { update } = useBook()
  const navigate = useNavigate()
  const disciplines = useDisciplines()
  return () => {
    const group = newGroup(newId(), t('group.defaultName', { n: groups.length + 1 }))
    const added = (s: Session) => withSetup(group, { disciplineId: nextDiscipline(s, disciplines), ...placeOf(s) })
    update((f) => withSession(f, sessionId, (s) => ({ ...s, groups: [...s.groups, added(s)] })))
    void navigate({ to: '/sessions/$sessionId/groups/$groupId', params: { sessionId, groupId: group.id } })
  }
}
