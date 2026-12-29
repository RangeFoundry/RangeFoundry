import { Anchor, Box, Button, Group, Text, Title } from '@mantine/core'
import {
  type Cartridge,
  type CartridgeRule,
  cartridgesNamedIn,
  cartridgesOf,
  type Discipline,
  distancesOf,
  type Federation,
  findById,
  isOwnDiscipline,
  settles,
} from '@rangefoundry/range-catalog'
import {
  type Catalogue,
  DisciplineRecord,
  openConditions,
  ownerText,
  type RecordLink,
  RecordRows,
  shotsOf,
  unbroken,
  useText,
} from '@rangefoundry/range-ui'
import { shotsFired } from '@rangefoundry/session-model'
import { resultsByDiscipline } from '@rangefoundry/session-stats'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactElement, useMemo, useRef, useState } from 'react'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { useCartridgeRules, useCartridges, useCatalogue, useDisciplines, useTargetFaces } from '../catalog.ts'
import { latePart } from '../late.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { OwnDisciplineActions } from '../OwnDisciplineActions.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import { ButtonLink, NotLoaded } from '../ui.tsx'

export const Route = createFileRoute('/library/disciplines/$disciplineId')({
  component: DisciplineScreen,
  // which of the distances or classes its rules leave a choice of, as the catalogue numbers them
  validateSearch: ({ choice }: Record<string, unknown>): { choice?: number } =>
    Number.isInteger(choice) ? { choice: Number(choice) } : {},
})

// with the chart, which a discipline never shot has no use for
const useResultsPart = latePart(() => import('../Results.tsx'))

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

/** Whether the user has shot the discipline `id`, also as a stage of another. */
function useIsShot(id: string): boolean {
  const { file } = useBook()
  const { faces, disciplines, cartridges } = useScoring()
  return useMemo(
    () =>
      file.sessions.some((s) => s.groups.some((g) => g.disciplineId === id && shotsFired(g) > 0)) ||
      [...resultsByDiscipline(file, { faces, disciplines, cartridges }).values()].some(([r]) => r?.disciplineId === id),
    [file, id, faces, disciplines, cartridges],
  )
}

/** Under the title: which discipline it is, and the way past the results to what the catalogue says. */
function Line(props: { of: Discipline; federations: readonly Federation[]; onDetails: () => void }): ReactElement {
  const { of, federations, onDetails } = props
  const t = useText()
  // of a choice of programmes the sum of all is the number of none
  const shots = of.targets.some((x) => x.choice !== undefined) ? 0 : shotsOf(of)
  const facts = [
    ownerText(federations, of.federation, t),
    of.number,
    distancesOf(of).join(', '),
    shots > 0 && t('count.shots', { n: shots }),
  ]
  return (
    <Box mt="-sm" mb="sm">
      <Text size="sm" c="dimmed">
        {facts
          .filter((x) => typeof x === 'string')
          .map(unbroken)
          .join(' · ')}
      </Text>
      <Text className="link-line">
        <Anchor component="button" type="button" onClick={onDetails}>
          {t('discipline.details')}
          <span aria-hidden="true">{'\u00a0↓'}</span>
        </Anchor>
      </Text>
    </Box>
  )
}

/** What the catalogue says of a discipline, and last what the user can do with it. */
function Details({ of: discipline, catalogue }: { of: Discipline; catalogue: Catalogue }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const faces = useTargetFaces() ?? []
  // a target the user has deleted has a name and no page
  const link: RecordLink = (kind, to) =>
    kind === 'faces' && !findById(catalogue.faces, to.id) ? to.name : recordLink(kind, to)
  return (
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
          <Cartridges discipline={discipline} />
          <ButtonLink
            className="words-wrap"
            variant="default"
            mt="lg"
            to="/library/design"
            search={{ from: discipline.id }}
          >
            {t('discipline.template')}
          </ButtonLink>
        </>
      )}
    </>
  )
}

function DisciplineScreen(): ReactElement {
  const t = useText()
  const { disciplineId } = Route.useParams()
  const { choice } = Route.useSearch()
  const navigate = Route.useNavigate()
  const catalogue = useCatalogue()
  const all = useDisciplines()
  const isShot = useIsShot(disciplineId)
  const results = useResultsPart(isShot)
  const [head, setHead] = useState<HTMLElement | null>(null)
  const details = useRef<HTMLHeadingElement>(null)
  const discipline = catalogue && findById(catalogue.disciplines, disciplineId)
  // what was shot in one that is gone still shows, under what is left of its name
  const name = discipline?.name ?? (isShot ? (findById(all ?? [], disciplineId)?.name ?? disciplineId) : undefined)
  const toDetails = () => {
    details.current?.scrollIntoView()
    details.current?.focus({ preventScroll: true })
  }
  return (
    <RecordPage
      kind="disciplines"
      loaded={catalogue !== undefined}
      record={name === undefined ? undefined : { name }}
      unknown={t('discipline.unknown')}
      print={discipline && (!isShot || results === 'failed') ? () => ({ discipline }) : undefined}
      actions={<Group ref={setHead} gap="xs" />}
    >
      {() =>
        catalogue && (
          <>
            {isShot && discipline && <Line of={discipline} federations={catalogue.federations} onDetails={toDetails} />}
            {isShot && results === undefined && <CatalogueLoading />}
            {isShot && results === 'failed' && <NotLoaded>{t('loading.failed')}</NotLoaded>}
            {isShot && results !== undefined && results !== 'failed' && (
              <results.DisciplineResults
                key={disciplineId}
                id={disciplineId}
                {...{ discipline, choice, head }}
                onChoice={(next) =>
                  void navigate({
                    search: { choice: next },
                    replace: true,
                    resetScroll: false,
                  })
                }
              />
            )}
            {isShot && discipline && (
              <Title ref={details} order={2} size="h3" tabIndex={-1} mt="xl" mb="xs">
                {t('discipline.details')}
              </Title>
            )}
            {discipline && <Details of={discipline} catalogue={catalogue} />}
          </>
        )
      }
    </RecordPage>
  )
}
