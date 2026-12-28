import { ActionIcon, Box, Button, Paper, SimpleGrid, Stack, Text, Title, UnstyledButton } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { dayText } from '@rangefoundry/locale-format'
import { loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import { CompareGrid, colon, forCompared, SubjectMark, TargetView, useText } from '@rangefoundry/range-ui'
import {
  type CompareItem,
  type CompareKind,
  chosenOf,
  itemsOf,
  letters,
  type Pair,
  pairsOf,
} from '@rangefoundry/session-compare'
import { compareSearch } from '@rangefoundry/session-compare/address'
import { shownName } from '@rangefoundry/session-model'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useCallback, useMemo, useRef, useState } from 'react'
import { useBook } from '../book.tsx'
import {
  isComparable,
  itemDay,
  itemText,
  joined,
  missing,
  PickList,
  PickSheet,
  useItemSetup,
} from '../ComparePicker.tsx'
import { useCatalogueFailed } from '../catalog.ts'
import { useCompared } from '../compared.ts'
import { PrintButton } from '../print.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import { ButtonLink, PageHead, wrapping } from '../ui.tsx'

export const Route = createFileRoute('/compare')({ component: Compare, validateSearch: compareSearch })

/** The picks with their marker and letter, each with a button to take it out. */
function Picks({ chosen, onRemove }: { chosen: readonly CompareItem[]; onRemove: (id: string) => void }): ReactElement {
  const t = useText()
  const setupOf = useItemSetup()
  return (
    <SimpleGrid component="ul" cols={{ base: 1, sm: 2 }} spacing={4} p={0} m={0} style={{ listStyle: 'none' }}>
      {chosen.map((item, i) => {
        const { name, where } = itemText(item, t)
        const label = `${letters[i]}${colon(t)}${name}`
        const { differs, same } = setupOf(item, chosen)
        const isCompared = chosen.length > 1
        // what is the same for all stands once under the values
        const more = isCompared ? joined(differs, where) : joined(same, where)
        return (
          <Paper key={item.id} component="li" withBorder radius="md" pl="sm" className="compare-pick">
            <SubjectMark index={i} />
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

/** The values and the shots of two picks or more. */
function Result({ chosen, wide }: { chosen: readonly CompareItem[]; wide: boolean }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { subjects, strays, distance, overlays, failed, note } = useCompared(chosen)
  const setupOf = useItemSetup()
  const named = overlays.map((o, i) => {
    const item = chosen[i]
    if (!item) return o
    return { ...o, label: joined(o.label, setupOf(item, chosen).differs) }
  })
  // once for all of them; a name that has some of it leaves that out
  const [same] = chosen.map((item) => setupOf(item, chosen).same).toSorted((a, b) => b.length - a.length)
  const picture = (
    <>
      <Title order={2} size="h4" mb="xs">
        {t('compare.aboutCentre')}
      </Title>
      <TargetView
        label={t('compare.target')}
        display={forCompared(display, subjects)}
        overlays={named}
        angleAt={distance}
      />
    </>
  )
  return (
    <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="lg">
      <Paper
        withBorder
        radius="md"
        p={{ base: 8, xs: 'sm' }}
        miw={0}
        component="section"
        aria-label={t('compare.values')}
      >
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
          picture={!wide && <Box className="compare-picture">{picture}</Box>}
        />
        {same && <Text size="sm">{`${subjects.map((s) => s.label).join(', ')}${colon(t)}${same}`}</Text>}
      </Paper>
      {wide && (
        <Paper withBorder radius="md" p="sm" miw={0}>
          {picture}
        </Paper>
      )}
    </SimpleGrid>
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
          return compareSearch({ ...last, pick: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] })
        },
      }),
    [navigate, items],
  )
  const onPick = (ids: string[]) => void navigate({ replace: true, search: compareSearch({ kind, pick: ids }) })
  const restart = (next: CompareKind) => void navigate({ replace: true, search: compareSearch({ kind: next }) })
  return {
    chosen,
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

function Compare(): ReactElement {
  const t = useText()
  const { faces, cartridges } = useScoring()
  const { chosen, isEmpty, pairs, onPick, gone, tooMany, list: picks } = usePicks()
  const [adding, setAdding] = useState(false)
  const add = useRef<HTMLButtonElement>(null)
  const side = useRef<HTMLDivElement>(null)
  // room for the list beside the result; without it the list is a sheet
  const wide = useMediaQuery('(min-width: 62em)', false, { getInitialValueInEffect: false })
  if (isEmpty)
    return (
      <>
        <PageHead title={t('nav.compare')} />
        <Text c="dimmed">{t('compare.nothing')}</Text>
        <ButtonLink to="/sessions" mt="md" {...wrapping}>
          {t('sessions.go')}
        </ButtonLink>
      </>
    )
  const list = { ...picks, faces, cartridges }
  return (
    <>
      <PageHead title={t('nav.compare')} actions={chosen.length >= 2 && <PrintButton of={{ chosen }} />} />
      <Box className={wide ? 'compare-split' : undefined}>
        <Box ref={side} miw={0} tabIndex={-1} style={{ outline: 'none' }}>
          <Stack gap="xs" mb="sm">
            {gone && <Text size="sm">{t('compare.gone')}</Text>}
            {tooMany && <Text size="sm">{t('compare.firstFour')}</Text>}
            {chosen.length > 0 && (
              <Picks
                chosen={chosen}
                onRemove={(id) => {
                  picks.onToggle(id)
                  // its button goes, so the focus moves to what stays
                  const next = add.current ?? side.current
                  next?.focus()
                }}
              />
            )}
            {chosen.length < 2 && <Text c="dimmed">{t.message(missing(picks.items, chosen.length))}</Text>}
            {!wide && (
              <Button
                ref={add}
                {...wrapping}
                variant={chosen.length < 2 ? 'filled' : 'default'}
                onClick={() => setAdding(true)}
              >
                {t('compare.add')}
              </Button>
            )}
          </Stack>
          {chosen.length === 0 && pairs.length > 0 && (
            <Pairs
              pairs={pairs}
              onPick={(ids) => {
                onPick(ids)
                // the pair goes, so the focus moves to where the result comes
                side.current?.focus()
              }}
            />
          )}
          {chosen.length >= 2 && <Result chosen={chosen} wide={wide} />}
        </Box>
        {/* after the result, which a keyboard then reaches before hundreds of rows; the grid puts it to the left */}
        {wide && (
          <Paper
            withBorder
            radius="md"
            p="md"
            className="compare-rail"
            component="section"
            aria-label={t('compare.add')}
          >
            <PickList {...list} />
          </Paper>
        )}
      </Box>
      {!wide && <PickSheet {...list} opened={adding} onClose={() => setAdding(false)} />}
    </>
  )
}
