/** What a session was shot with, each once, as the ways to their pages. */
import { Stack, Title } from '@mantine/core'
import { Facts, unbroken, useText } from '@rangefoundry/range-ui'
import { type Session, shotsFired } from '@rangefoundry/session-model'
import { Fragment, type ReactElement } from 'react'
import { recordLink } from './library-links.tsx'
import { useIdNow } from './listed-ammunition.ts'
import { useShotNames } from './shot-names.ts'

const kinds = [
  ['weapon', 'weapons', 'setup.weapon'],
  ['ammunition', 'ammunition', 'setup.ammunition'],
  ['cartridge', 'cartridges', 'setup.cartridge'],
] as const

export function ShotWith({ session }: { session: Session }): ReactElement | null {
  const t = useText()
  const idNow = useIdNow()
  const { nameOf, detailOf, hasPage } = useShotNames()
  const shot = session.groups.filter((g) => shotsFired(g) > 0 || g.velocities?.length)
  const facts = kinds.flatMap(([kind, list, label]): [string, ReactElement][] => {
    const named = shot.flatMap((g) => g[`${kind}Id`] ?? [])
    const all = [...new Set(kind === 'ammunition' ? named.map(idNow) : named)].map((id) => ({
      id,
      name: unbroken(nameOf(kind, id)),
    }))
    if (all.length === 0) return []
    const rows = all.map(({ id, name }) => (
      <Fragment key={id}>
        {hasPage(kind, id) ? recordLink(list, { id, name }, {}, session.id) : name}
        {kind === 'ammunition' && all.some((o) => o.id !== id && o.name === name) && <small> {detailOf(id)}</small>}
      </Fragment>
    ))
    // several under each other are each as high as a finger
    const several = rows.map((row) => (
      <div key={row.key} className="link-line">
        {row}
      </div>
    ))
    return [[t(label), rows.length > 1 ? <Stack gap="xs">{several}</Stack> : <>{rows}</>]]
  })
  if (facts.length === 0) return null
  const title = t('session.shotWith')
  return (
    <section>
      <Title order={2} size="h4">
        {title}
      </Title>
      <Facts label={title} facts={facts} />
    </section>
  )
}
