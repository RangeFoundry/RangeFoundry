/** The weapons and the ammunition used in what the statistics show. */
import { Button, Text, Title } from '@mantine/core'
import { RecordRows, useText } from '@rangefoundry/range-ui'
import { ammunitionOf, isListedId, type Session, weaponOf } from '@rangefoundry/session-model'
import { type IdsOf, usesOf } from '@rangefoundry/session-stats'
import { addEnglish, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useState } from 'react'
import { useBook } from './book.tsx'
import { addressOf } from './library-address.ts'
import { recordLink } from './library-links.tsx'
import { type StatsFilter, useShotNames } from './StatsFilter.tsx'
import { AnchorLink } from './ui.tsx'
import { usedText } from './weapon-use.ts'

addEnglish(enWeapon)

/** So many rows a list starts with. */
const first = 3

/** The first of `rows`, and under them the button that shows all in place. */
export function useFirst<T>(rows: readonly T[]): [shown: readonly T[], button: ReactNode] {
  const t = useText()
  const [all, setAll] = useState(false)
  if (rows.length <= first) return [rows, undefined]
  return [
    all ? rows : rows.slice(0, first),
    <Button key="all" className="words-wrap" variant="default" mt="xs" aria-expanded={all} onClick={() => setAll(!all)}>
      {all ? t('entries.showLess') : t('entries.showAll', { n: rows.length })}
    </Button>,
  ]
}

export function Part({
  title,
  note,
  children,
}: {
  title: string
  note?: string | undefined
  children: ReactNode
}): ReactElement {
  return (
    <section aria-label={title}>
      <Title order={2} size="h4">
        {title}
      </Title>
      {note && (
        <Text size="sm" c="dimmed">
          {note}
        </Text>
      )}
      {children}
    </section>
  )
}

interface UsedProps {
  sessions: readonly Session[]
  linkTo: StatsFilter['linkTo']
  idsOf: IdsOf
  /** What only these are of, under the title. */
  note?: string | undefined
  /** The way to the list of all in place of the button. */
  toList?: boolean
}

/** The weapons or the ammunition used in `sessions`, the one used last first, with no word on how well: that would be a ranking. */
export function UsedWith(props: UsedProps & { kind: 'weapon' | 'ammunition' }): ReactElement | null {
  const { kind, sessions, linkTo, idsOf, note, toList = false } = props
  const t = useText()
  const { file } = useBook()
  const { nameOf, detailOf } = useShotNames()
  const all = [...usesOf(sessions, idsOf[kind])].map(([id, use]) => ({ id, use, name: nameOf(kind, id) }))
  const [shown, button] = useFirst(all)
  if (all.length === 0) return null
  const list = kind === 'weapon' ? 'weapons' : 'ammunition'
  const title = t(`library.${list}`)
  // a deleted one has a page while a group names it
  const hasPage = (id: string) =>
    isListedId(id) || (kind === 'weapon' ? weaponOf(file, { weaponId: id }) : ammunitionOf(file, { ammunitionId: id }))
  return (
    <Part title={title} note={note}>
      <RecordRows
        label={title}
        rows={shown.map(({ id, use, name }) => ({
          id,
          name: hasPage(id) ? recordLink(list, { id, name }, linkTo(kind)) : name,
          facts: kind === 'ammunition' && all.some((o) => o.id !== id && o.name === name) ? detailOf(id) : undefined,
          use: usedText(use, t),
        }))}
      />
      {toList ? (
        <Text className="link-line">
          <AnchorLink to="/library" search={addressOf(list)}>
            {t(kind === 'weapon' ? 'stats.allWeapons' : 'stats.allAmmunition')}
            <span aria-hidden="true">{'\u00a0›'}</span>
          </AnchorLink>
        </Text>
      ) : (
        button
      )}
    </Part>
  )
}

/** Both. Of a `variant` of a discipline the pages behind the rows count more: they say which it is. */
export function UsedWithBoth({ variant, ...props }: UsedProps & { variant?: string | undefined }): ReactElement {
  const t = useText()
  const note = variant && `${t('weapon.variant')}: ${variant}`
  return (
    <>
      <UsedWith kind="weapon" {...props} note={note} />
      <UsedWith kind="ammunition" {...props} note={note} />
    </>
  )
}
