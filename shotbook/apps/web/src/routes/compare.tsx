import { ActionIcon, Box, Button, Paper, SimpleGrid, Stack, Text, Title, UnstyledButton } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { dayText } from '@rangefoundry/locale-format'
import { findById, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import {
  CompareGrid,
  colon,
  forCompared,
  outOf,
  resultName,
  SubjectMark,
  TargetView,
  unbroken,
  useText,
} from '@rangefoundry/range-ui'
import {
  type CompareItem,
  type CompareKind,
  chosenOf,
  itemsOf,
  letters,
  type Pair,
  pairsOf,
  partnersOf,
  withPick,
} from '@rangefoundry/session-compare'
import { compareSearch } from '@rangefoundry/session-compare/address'
import { shownName } from '@rangefoundry/session-model'
import { type PastResult, resultsByDiscipline } from '@rangefoundry/session-stats'
import { addEnglish, enProgress, type Translate } from '@rangefoundry/shotbook-texts'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  type MouseEvent,
  type MouseEventHandler,
  type ReactElement,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useBook } from '../book.tsx'
import {
  isComparable,
  itemDay,
  itemText,
  joined,
  missing,
  PickSheet,
  useItemSetup,
  useLoadDifferenceText,
} from '../ComparePicker.tsx'
import { useCatalogueFailed } from '../catalog.ts'
import { useCompared } from '../compared.ts'
import { statsBefore } from '../library-address.ts'
import { PrintButton } from '../print.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import { AnchorLink, ButtonLink, PageHead, wrapping } from '../ui.tsx'

// how the results call a session that is not complete
addEnglish(enProgress)

export const Route = createFileRoute('/compare')({ component: Compare, validateSearch: compareSearch })

/** What tells a session from the others in a few words: its day, or its place where the day is its name. */
const shortWhere = (item: CompareItem, t: Translate) =>
  shownName(item.session) ? itemDay(item, t) : (item.session.place ?? '')

/** The picks, each with a button to take it out; with their marker and letter once there are two. */
function Picks({
  chosen,
  score,
  onRemove,
}: {
  chosen: readonly CompareItem[]
  /** What a pick on its own scored, and whether that is not of a whole programme. */
  score?: string | undefined
  onRemove: (id: string) => void
}): ReactElement {
  const t = useText()
  const setupOf = useItemSetup()
  const isCompared = chosen.length > 1
  return (
    <SimpleGrid
      component="ul"
      cols={{ base: 1, sm: isCompared ? 2 : 1 }}
      spacing={4}
      p={0}
      m={0}
      style={{ listStyle: 'none' }}
    >
      {chosen.map((item, i) => {
        const { name, where } = itemText(item, t)
        const label = isCompared ? `${letters[i]}${colon(t)}${name}` : name
        const { differs, same } = setupOf(item, chosen)
        // what is the same for all stands once under the values
        const alone = score ? joined(shortWhere(item, t), score) : joined(same, where)
        const more = isCompared ? joined(differs, where) : alone
        return (
          <Paper key={item.id} component="li" withBorder radius="md" pl="sm" className="compare-pick">
            {isCompared && <SubjectMark index={i} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <Text fw={700} lh={1.3} truncate>
                {label}
              </Text>
              {more && (
                // one line on a phone, where the result is to stay in view
                <Text size="sm" c="dimmed" lh={1.3} className="compare-pick-more" data-cut={isCompared || undefined}>
                  {more}
                </Text>
              )}
            </div>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={t('compare.remove', { name: label })}
              onClick={() => onRemove(item.id)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </ActionIcon>
          </Paper>
        )
      })}
    </SimpleGrid>
  )
}

/** So many of each kind are offered; the list has all. */
const mostOffered = 5

/** The sum of a part of the programme says nothing beside a whole one. */
const isWhole = ({ state }: PastResult) => state === undefined || state === 'complete'

interface Offer {
  /** What they have in common with the pick. */
  reason?: string
  /** `more`: what tells it from the pick, in place of where it was shot. */
  rows: { item: CompareItem; score?: string | undefined; more?: string }[]
}

interface OfferSection {
  title: string
  offers: Offer[]
}

/** What to compare the only pick `one` with: the earlier sessions of its disciplines, else the other groups of its session, then what was shot elsewhere with the same setup. */
function useOffers(one: CompareItem | undefined, items: readonly CompareItem[], isSettled: boolean) {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const { faces, disciplines, cartridges } = useScoring()
  const setupOf = useItemSetup()
  const past = useMemo(() => {
    if (!one || one.group || !isSettled || !faces || !disciplines) return []
    const all = [...resultsByDiscipline(file, { faces, disciplines, cartridges }).values()]
    return all.flatMap((results) => {
      const at = results.findIndex((r) => r.session.id === one.id)
      const own = results[at]
      // a stage that counts for another discipline too is part of the whole
      if (!own || own.stageOf !== undefined) return []
      return [{ own, earlier: results.slice(at + 1).filter(isWhole), later: results.slice(0, at).filter(isWhole) }]
    })
  }, [one, file, faces, disciplines, cartridges, isSettled])
  const partners = useMemo(
    () => (one && isSettled ? partnersOf(one.id, items, disciplines, faces) : undefined),
    [one, items, disciplines, faces, isSettled],
  )
  const byId = new Map(items.map((i) => [i.id, i]))
  const own = past.map((p) => p.own)
  const nameOf = (result: PastResult) => {
    const { disciplineId = '' } = result
    const name = findById(disciplines ?? [], disciplineId)?.name ?? disciplineId
    return resultName(name, result, own, (id) => findById(faces ?? [], id)?.name)
  }
  const hasEarlier = past.some((p) => p.earlier.length > 0)
  const ofDiscipline = past.flatMap(({ own: result, earlier, later }): Offer[] => {
    const rows = (hasEarlier ? earlier : later).slice(0, mostOffered).flatMap((r) => {
      const item = byId.get(r.session.id)
      return item ? [{ item, score: outOf(r, display, t) }] : []
    })
    return rows.length > 0 ? [{ reason: t('compare.sameDiscipline', { name: unbroken(nameOf(result)) }), rows }] : []
  })
  const { inSession = [], elsewhere } = partners ?? {}
  const same: OfferSection[] = [
    {
      title: t('compare.thisSession'),
      offers: [
        {
          rows: inSession
            .slice(0, mostOffered)
            .map((item) => ({ item, more: setupOf(item, one && [one, item]).differs })),
        },
      ],
    },
    {
      title: t('compare.otherSessions'),
      offers: elsewhere
        ? [
            {
              reason: t(`compare.pair.${elsewhere.reason}`),
              rows: elsewhere.items.slice(0, mostOffered).map((item) => ({ item })),
            },
          ]
        : [],
    },
  ]
  const title = hasEarlier ? t('compare.earlier') : t('compare.otherSessions')
  const sections = ofDiscipline.length > 0 ? [{ title, offers: ofDiscipline }] : same
  const [only, ...others] = own
  const sum = only && others.length === 0 ? outOf(only, display, t)?.replaceAll(' ', '\u00a0') : undefined
  const state = only?.state === 'complete' ? undefined : only?.state
  return {
    sections: sections.filter((s) => s.offers.some((o) => o.rows.length > 0)),
    score: sum && joined(sum, state && t(`results.${state}`)),
  }
}

/** What goes with the only pick: one tap compares the two. */
function Offers({ title, offers, onPick }: OfferSection & { onPick: (id: string) => void }): ReactElement {
  const t = useText()
  return (
    <section aria-label={title}>
      <Title order={2} size="h4">
        {title}
      </Title>
      {offers.map(({ reason = '', rows }) => (
        <div key={reason}>
          {reason && (
            <Text size="sm" c="dimmed" mt={4}>
              {reason}
            </Text>
          )}
          {rows.map(({ item, score, more: differs }) => {
            const { name, where } = itemText(item, t)
            const more = differs ?? (score ? shortWhere(item, t) : where)
            return (
              <UnstyledButton key={item.id} className="compare-offer" onClick={() => onPick(item.id)}>
                <span>
                  <Text component="span" display="block" fw={700} lh={1.3}>
                    {name}
                  </Text>{' '}
                  {more && (
                    <Text component="span" display="block" size="sm" c="dimmed" lh={1.3}>
                      {more}
                    </Text>
                  )}
                </span>{' '}
                <Text component="span" fw={700} style={{ whiteSpace: 'nowrap' }}>
                  {score} <span aria-hidden="true">›</span>
                </Text>
              </UnstyledButton>
            )
          })}
        </div>
      ))}
    </section>
  )
}

/** The values and the shots of two picks or more. */
function Result({ chosen, wide }: { chosen: readonly CompareItem[]; wide: boolean }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { subjects, strays, distance, overlays, failed, note } = useCompared(chosen)
  const setupOf = useItemSetup()
  const difference = useLoadDifferenceText()(chosen)
  // once for all of them; a name that has some of it leaves that out
  const [same] = chosen.map((item) => setupOf(item, chosen).same).toSorted((a, b) => b.length - a.length)
  return (
    <section aria-label={t('compare.values')}>
      {difference && (
        <Title order={2} size="h4" mb="xs">
          {difference}
        </Title>
      )}
      {failed.map((line) => (
        <Text key={line} fw={700} mb="xs">
          {line}
        </Text>
      ))}
      <CompareGrid
        subjects={subjects}
        display={display}
        strays={strays}
        note={note}
        // on a phone before the table, to be seen at once
        isBeside={wide}
        picture={
          <Box className="compare-picture">
            <Title order={2} size="h4" mb="xs">
              {t('compare.aboutCentre')}
            </Title>
            <TargetView
              label={t('compare.target')}
              display={forCompared(display, subjects)}
              overlays={overlays}
              // the picks above have the marks with the names
              noLegend
              angleAt={distance}
            />
          </Box>
        }
      />
      {same && <Text size="sm">{`${subjects.map((s) => s.label).join(', ')}${colon(t)}${same}`}</Text>}
    </section>
  )
}

/** Pairs to compare with one tap. */
function Pairs({ pairs, onPick }: { pairs: readonly Pair[]; onPick: (ids: string[]) => void }): ReactElement {
  const t = useText()
  return (
    <Stack component="section" gap="xs" aria-label={t('compare.pairs')}>
      <Title order={2} size="h4">
        {t('compare.pairs')}
      </Title>
      {pairs.map(({ reason, items }) => {
        const [older, newer] = items
        // both have the same day then: it leaves the place in the line to the names, and stands once below
        const isOneSession = older.session.id === newer.session.id
        return (
          <UnstyledButton key={reason} className="compare-pair" onClick={() => onPick(items.map((i) => i.id))}>
            {items.map((item, i) => {
              const { name } = itemText(item, t)
              const [day, title] = [itemDay(item, t), shownName(item.session)]
              const more = [!isOneSession && name !== day && day, item.group && title, item.session.place]
              return (
                <span key={item.id} className="compare-pair-side">
                  <SubjectMark index={i} />
                  <span>
                    <Text component="span" lineClamp={2} lh={1.3} fw={700}>
                      {`${letters[i]}${colon(t)}${name}`}
                    </Text>
                    {/* the day tells the two apart, so it stands first, and a long name cuts none of it */}
                    <Text component="span" lineClamp={2} lh={1.3}>
                      {more.filter(Boolean).join(', ')}
                    </Text>
                  </span>
                </span>
              )
            })}
            <Text component="span" display="block" size="sm" c="dimmed" lh={1.3}>
              {t(`compare.pair.${reason}`)}
              {isOneSession && ` · ${dayText(older.session.date, t.language)}`}
            </Text>
          </UnstyledButton>
        )
      })}
    </Stack>
  )
}

const noPicks: string[] = []

/** The kind and the picks, kept in the address, so Back and a reload have them; a change replaces it: Back leaves the screen instead of undoing ticks one by one. */
function usePicks() {
  const { file } = useBook()
  const { disciplines, faces } = useScoring()
  const noDisciplines = useCatalogueFailed(loadDisciplines)
  const noFaces = useCatalogueFailed(loadTargetFaces)
  // not while they load: they may take a pair away
  const settled = (disciplines || noDisciplines) && (faces || noFaces)
  const { kind = 'groups' as const, pick = noPicks } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const items = useMemo(() => itemsOf(file, kind), [file, kind])
  const chosen = chosenOf(items, pick)
  const found = pick.filter((id) => items.some((i) => i.id === id)).length
  const onToggle = useCallback(
    (id: string) =>
      void navigate({
        replace: true,
        search: (last) => {
          const ids = chosenOf(items, last.pick ?? []).map((c) => c.id)
          return compareSearch({
            ...last,
            pick: ids.includes(id) ? ids.filter((x) => x !== id) : withPick(items, ids, id),
          })
        },
      }),
    [navigate, items],
  )
  const onPick = (ids: string[]) => void navigate({ replace: true, search: compareSearch({ kind, pick: ids }) })
  const restart = (next: CompareKind) => void navigate({ replace: true, search: compareSearch({ kind: next }) })
  return {
    chosen,
    /** The catalogue is there, or will not come. */
    isSettled: Boolean(settled),
    /** There is nothing to pick, nor to take out. */
    isEmpty: chosen.length === 0 && !file.sessions.some(isComparable),
    pairs: useMemo(() => (settled ? pairsOf(items, disciplines, faces) : []), [items, disciplines, faces, settled]),
    onPick,
    /** Some pick is not in the file. */
    gone: found < pick.length,
    /** The address has more than can be compared. */
    tooMany: found > chosen.length,
    // a pick without a shot, from a link, stays to be taken out
    list: {
      kind,
      items: useMemo(() => items.filter((i) => isComparable(i) || pick.includes(i.id)), [items, pick]),
      picked: chosen.map((c) => c.id),
      onToggle,
      onKind: restart,
      onClear: () => restart(kind),
    },
  }
}

/** Before there is a comparison: what goes with the only pick, or in words what is missing, and the way to the list. */
function Next(props: {
  sections: readonly OfferSection[]
  missing: string
  choose: string
  onChoose: MouseEventHandler<HTMLButtonElement>
  onPick: (id: string) => void
}): ReactElement {
  const { sections, onPick } = props
  const hasOffers = sections.length > 0
  return (
    <>
      {sections.map((s) => (
        <Offers key={s.title} {...s} onPick={onPick} />
      ))}
      {!hasOffers && <Text c="dimmed">{props.missing}</Text>}
      <Button {...wrapping} variant={hasOffers ? 'default' : 'filled'} onClick={props.onChoose}>
        {props.choose}
      </Button>
    </>
  )
}

const Back = () => (
  <AnchorLink to="/stats" search={statsBefore() ?? {}}>
    {useText()('nav.stats')}
  </AnchorLink>
)

function Nothing(): ReactElement {
  const t = useText()
  return (
    <>
      <PageHead title={t('nav.compare')} back={<Back />} />
      <Text c="dimmed">{t('compare.nothing')}</Text>
      <ButtonLink to="/sessions" mt="md" {...wrapping}>
        {t('sessions.go')}
      </ButtonLink>
    </>
  )
}

/** The sheet gives the focus back to the button that opened it; `toMain` takes it where the picks took that button away. */
function usePickSheet(toMain: () => void) {
  const [opened, setOpened] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  return {
    choose: (e: MouseEvent<HTMLButtonElement>) => {
      opener.current = e.currentTarget
      setOpened(true)
    },
    opened,
    onClose: () => setOpened(false),
    onExitTransitionEnd: () => {
      if (!opener.current?.isConnected) toMain()
    },
  }
}

/** Beside the buttons it stays in one line. */
const ComparedTitle = () => (
  <Title order={1} size="h2" tabIndex={-1} className="compare-title">
    {useText()('nav.compare')}
  </Title>
)

function Compare(): ReactElement {
  const t = useText()
  const { faces, cartridges } = useScoring()
  const { chosen, isSettled, isEmpty, pairs, onPick, gone, tooMany, list: picks } = usePicks()
  const main = useRef<HTMLDivElement>(null)
  // room for the values beside the picture
  const wide = useMediaQuery('(min-width: 62em)', false, { getInitialValueInEffect: false })
  const isCompared = chosen.length >= 2
  const { sections, score } = useOffers(isCompared ? undefined : chosen[0], picks.items, isSettled)
  // what was pressed goes, so the focus moves to what takes its place
  const toMain = () => main.current?.focus()
  const { choose, ...sheet } = usePickSheet(toMain)
  if (isEmpty) return <Nothing />
  return (
    <>
      <PageHead
        title={t('nav.compare')}
        back={<Back />}
        heading={isCompared && <ComparedTitle />}
        // a phone shows the picks and the answer in its first screen
        tight={isCompared && !wide}
        actions={
          isCompared && (
            <>
              <Button variant="default" px="sm" onClick={choose}>
                {t('compare.change')}
              </Button>
              <PrintButton of={{ chosen }} />
            </>
          )
        }
      />
      <Stack
        ref={main}
        gap={isCompared ? 'xs' : 'sm'}
        maw={isCompared ? undefined : 680}
        tabIndex={-1}
        style={{ outline: 'none' }}
      >
        {gone && <Text size="sm">{t('compare.gone')}</Text>}
        {tooMany && <Text size="sm">{t('compare.firstFour')}</Text>}
        {chosen.length > 0 && (
          <Picks
            chosen={chosen}
            score={score}
            onRemove={(id) => {
              picks.onToggle(id)
              toMain()
            }}
          />
        )}
        {isCompared ? (
          <Result chosen={chosen} wide={wide} />
        ) : (
          <>
            <Next
              sections={sections}
              missing={t.message(missing(picks.items, chosen.length))}
              choose={t(chosen.length > 0 ? 'compare.other' : 'compare.add')}
              onChoose={choose}
              onPick={(id) => {
                picks.onToggle(id)
                toMain()
              }}
            />
            {chosen.length === 0 && pairs.length > 0 && (
              <Pairs
                pairs={pairs}
                onPick={(ids) => {
                  onPick(ids)
                  toMain()
                }}
              />
            )}
          </>
        )}
      </Stack>
      <PickSheet {...picks} {...sheet} {...{ faces, cartridges }} />
    </>
  )
}
