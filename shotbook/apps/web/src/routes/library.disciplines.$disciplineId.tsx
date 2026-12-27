import { Button, Text, Title } from '@mantine/core'
import {
  type Cartridge,
  type CartridgeRule,
  cartridgesNamedIn,
  cartridgesOf,
  type Discipline,
  findById,
  isOwnDiscipline,
  settles,
} from '@rangefoundry/range-catalog'
import { DisciplineRecord, openConditions, type RecordLink, RecordRows, useText } from '@rangefoundry/range-ui'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactElement, useState } from 'react'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { useCartridgeRules, useCartridges, useCatalogue, useTargetFaces } from '../catalog.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { OwnDisciplineActions } from '../OwnDisciplineActions.tsx'
import { useSettings } from '../settings.tsx'
import { ButtonLink } from '../ui.tsx'

export const Route = createFileRoute('/library/disciplines/$disciplineId')({ component: DisciplineScreen })

/** How many cartridges the page starts with, or all common ones where they are more: a limit by size may cover hundreds. */
const first = 10

/** The heading over the cartridges of a discipline; without a rule they are those in its name. */
function titleOf(rule: CartridgeRule | undefined, shot: readonly Cartridge[]) {
  if (shot.length === 0) return 'library.cartridges'
  if (!rule) return 'discipline.cartridges'
  return shot.every((c) => c.kind === 'air') ? 'discipline.pellets' : 'library.cartridges'
}

/** The cartridges the rules of a discipline allow, or cover while they ask for more; without a rule those in its name. */
function Cartridges({ discipline }: { discipline: Discipline }): ReactElement {
  const t = useText()
  const cartridges = useCartridges()
  const rules = useCartridgeRules()
  const [all, setAll] = useState(false)
  if (!cartridges || !rules) return <CatalogueLoading />
  const rule = rules.find((r) => r.disciplines.includes(discipline.id))
  const shot = rule ? cartridgesOf(rule, cartridges) : cartridgesNamedIn(discipline, cartridges)
  const title = t(titleOf(rule, shot))
  const start = Math.max(first, shot.filter((c) => c.common).length)
  return (
    <>
      <Title order={2} size="h4" mb="xs">
        {title}
      </Title>
      {rule?.calibre && <Text>{t('discipline.calibre', { calibre: rule.calibre })}</Text>}
      <Text>
        {rule
          ? [t(settles(rule) ? 'cartridge.allowed' : 'cartridge.check'), ...openConditions(rule, t)].join(' · ')
          : t('discipline.noRule')}
      </Text>
      <RecordRows
        label={title}
        rows={shot.slice(0, all ? undefined : start).map((c) => ({ id: c.id, name: recordLink('cartridges', c) }))}
      />
      {shot.length > start && (
        <Button variant="default" mt="xs" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('entries.showLess') : t('entries.showAll', { n: shot.length })}
        </Button>
      )}
      {rule && (
        <Text size="sm" c="dimmed" mt="xs">
          {t('setup.bookDecides')}
        </Text>
      )}
    </>
  )
}

function DisciplineScreen(): ReactElement {
  const t = useText()
  const { disciplineId } = Route.useParams()
  const { display } = useSettings()
  const catalogue = useCatalogue()
  const faces = useTargetFaces() ?? []
  const record = catalogue && findById(catalogue.disciplines, disciplineId)
  // a target the user has deleted has a name and no page
  const link: RecordLink = (kind, to) =>
    kind === 'faces' && !findById(catalogue?.faces ?? [], to.id) ? to.name : recordLink(kind, to)
  return (
    <RecordPage
      kind="disciplines"
      loaded={catalogue !== undefined}
      record={record}
      unknown={t('discipline.unknown')}
      print={(discipline) => ({ discipline })}
    >
      {(discipline) =>
        catalogue && (
          <>
            <DisciplineRecord
              discipline={discipline}
              federation={findById(catalogue.federations, discipline.federation)}
              faces={faces}
              display={display}
              link={link}
              disciplines={catalogue.disciplines}
            />
            {isOwnDiscipline(discipline) ? (
              <OwnDisciplineActions discipline={discipline} />
            ) : (
              <>
                <ButtonLink
                  className="words-wrap"
                  variant="default"
                  mb="lg"
                  to="/library/design"
                  search={{ from: discipline.id }}
                >
                  {t('discipline.template')}
                </ButtonLink>
                <Cartridges discipline={discipline} />
              </>
            )}
          </>
        )
      }
    </RecordPage>
  )
}
