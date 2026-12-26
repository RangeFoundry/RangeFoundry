/** What goes on paper in place of the screen: a session, a group or a comparison, complete, with nothing to tap. */
import { Button, Stack, Switch, Table, Text, Title } from '@mantine/core'
import { dayText, formatQuantity } from '@rangefoundry/locale-format'
import {
  bullName,
  CompareGrid,
  ellipseText,
  forCompared,
  forPlace,
  forSizes,
  GroupStats,
  hasBulls,
  type OverlayKey,
  ringTexts,
  Sheet,
  SubjectMark,
  scoreWords,
  shown,
  shownTo,
  TargetView,
  type TargetZoom,
  useText,
  VelocityStats,
} from '@rangefoundry/range-ui'
import type { CompareItem } from '@rangefoundry/session-compare'
import { type Group, type Session, shotFaceId, shownName } from '@rangefoundry/session-model'
import { bullOf, readsLow, sessionStats } from '@rangefoundry/session-stats'
import { type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { useCatalogueFailed, useTargetFaces } from './catalog.ts'
import { useCompared } from './compared.ts'
import type { GroupResult } from './group-result.ts'
import { useShown } from './overlays.ts'
import type { PhotoOfGroup } from './photos.ts'
import printCss from './print.css?inline'
import { useGroupResult, useWeather } from './print.tsx'
import { SessionScore } from './SessionScore.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { useGroupText, useSetupText } from './setup-text.ts'
import { useNoSingleText, useSessionDistance } from './stages.ts'
import { useSuggestions } from './suggestions.ts'
import { faceOf } from './TargetPanel.tsx'

export type Printed =
  | { session: Session }
  | { session: Session; group: Group; photo: PhotoOfGroup['photo'] }
  | { chosen: readonly CompareItem[] }

const maker = 'Shotbook by RangeFoundry'

/** The margins, with room for the holes of a folder at the left, and at the top of a page that lies across. In them on every page, where the browser can: whose it is and the number of the page. The other browsers put a head of their own there. */
const pageOf = (text: string) => `@page {
  margin: 20mm 12mm 16mm 22mm;
  font: 8pt system-ui, sans-serif;
  color: #495057;
  @bottom-left { content: ${cssText(text)} }
  @bottom-center { content: ${cssText(maker)} }
  @bottom-right { content: counter(page) " / " counter(pages) }
}`

/** `text` as a string of CSS inside a style element; a long name ends early. */
const cssText = (text: string) =>
  `"${(text.length > 60 ? `${text.slice(0, 60)}…` : text).replaceAll(
    /["\\<\n\r\f]/g,
    (c) => `\\${c.codePointAt(0)?.toString(16)} `,
  )}"`

const none = '–'
const onlyTexts = (all: readonly (string | false | undefined)[]) => all.filter((x) => typeof x === 'string' && x !== '')
const still = () => undefined

/** When and where it was, how far away, and the note. */
function Head({
  session,
  title,
  distance,
}: {
  session: Session
  title: string
  distance?: string | undefined
}): ReactElement {
  const { language } = useSettings().display
  const place = onlyTexts([
    title !== dayText(session.date, language) && dayText(session.date, language),
    session.place,
    useWeather(session),
    distance,
  ])
  return (
    <header>
      <Title order={1} size="h2">
        {title}
      </Title>
      {place.length > 0 && <Text>{place.join(' · ')}</Text>}
      {session.notes && <Text className="print-note">{session.notes}</Text>}
    </header>
  )
}

/** Gives what a group was shot with, and says where shots have no face, so no score; `isAlone`: with its distance, which else stands above all groups. */
function useGroupSetup(): (session: Session, group: Group, isAlone?: boolean) => string {
  const t = useText()
  const [setupText, groupText, noSingle] = [useSetupText(), useGroupText(), useNoSingleText()]
  const faces = useTargetFaces()
  // a sheet of several bulls is drawn before it is confirmed, which the words beside it say
  return (session, group, isAlone = false) => {
    const noFace = group.shots.length > 0 && !hasBulls(faceOf(shotFaceId(group), faces)) ? t('setup.noFace') : undefined
    return isAlone ? setupText(group, noFace, noSingle(session, group)) : groupText(session, group, noFace)
  }
}

/** The target of `group`: as near as its shots and the point of aim allow, a sheet of several bulls whole. */
function Target(props: { group: Group; result: GroupResult; photo?: PhotoOfGroup['photo'] }): ReactElement {
  const { group, result, photo } = props
  const t = useText()
  const { display } = useSettings()
  const recognised = faceOf(shotFaceId(group), useTargetFaces())
  // a face to confirm is drawn only where the sizes rest on it, which the words say
  const face = group.faceId !== undefined || hasBulls(recognised) ? recognised : undefined
  const isSheet = hasBulls(face)
  const zoom: TargetZoom = {
    zoomed: isSheet || group.shots.length === 0 ? {} : { fit: [...group.shots, group.aim] },
    zoom: still,
    isWhole: isSheet,
    toWhole: still,
    toShots: still,
  }
  const show: OverlayKey[] = ['numbers', ...(isSheet ? [] : (['aim', 'offset', 'extremeSpread'] as const))]
  return (
    <div className="print-target">
      <TargetView
        label={t('target.label.look')}
        display={display}
        face={face}
        photo={photo}
        shots={group.shots}
        aim={group.aim}
        stats={result.stats}
        show={show}
        numberAll
        zoom={zoom}
      />
    </div>
  )
}

/** All values of a group. */
function Values({ group, result }: { group: Group; result: GroupResult }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { stats, countsTenths, open } = result
  // on screen the words for these ask for a value
  const asks = result.score && 'issue' in result.score && !['no-rings', 'ring-marks'].includes(result.score.issue.code)
  const score = asks ? undefined : result.score
  const ellipse = ellipseText(stats, display, t)
  return (
    <div className="print-values">
      {group.shots.length === 0 && !group.velocities?.length && <Text size="sm">{t('shots.none')}</Text>}
      {group.shots.length > 0 && <GroupStats {...{ stats, score, countsTenths, open, display }} />}
      {ellipse && (
        <Text size="sm">
          {t('overlay.sd', { n: 1 })} <b>{ellipse}</b>
        </Text>
      )}
      {group.velocities?.length ? <VelocityStats stats={stats} display={display} /> : null}
    </div>
  )
}

/** What the words of the values mean, once for all `results`. */
function Meaning({ results }: { results: readonly GroupResult[] }): ReactElement {
  const t = useText()
  return (
    <div className="print-meaning">
      {results.some((r) => r.stats.cep) && (
        <Text size="xs" c="dimmed">
          {t('stat.cepMeaning')}
        </Text>
      )}
      {results.some((r) => readsLow(r.stats.shotCount)) && (
        <Text size="xs" c="dimmed">
          {t('stat.readsLow')}
        </Text>
      )}
    </div>
  )
}

/** A table of `rows`, in up to `most` columns beside each other. */
function Rows(props: {
  title: string
  heads: readonly string[]
  rows: readonly (readonly ReactNode[])[]
  most: number
}): ReactElement {
  const { title, heads, rows, most } = props
  const columns = Math.min(most, Math.ceil(rows.length / 2))
  const high = Math.ceil(rows.length / columns)
  return (
    <section className="print-whole">
      <Title order={2} size="h4">
        {title}
      </Title>
      <div className="print-columns">
        {Array.from({ length: columns }, (_, c) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a part of the table has nothing but its place
          <Table key={c} verticalSpacing={2} horizontalSpacing={4}>
            <Table.Thead>
              <Table.Tr>
                {heads.map((head) => (
                  <Table.Th key={head} scope="col">
                    {head}
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.slice(c * high, (c + 1) * high).map((cells, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
                <Table.Tr key={i}>
                  {cells.map((cell, j) => (
                    <Table.Td key={heads[j]}>{cell}</Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        ))}
      </div>
    </section>
  )
}

/** The number of an entry, and what is special about it. */
const Numbered = ({ n, words }: { n: number; words: readonly (string | false | undefined)[] }): ReactElement => (
  <>
    <b>{n}</b> <small className="print-words">{onlyTexts(words).join(', ')}</small>
  </>
)

/** All shots of `group`. */
function Shots({ group, result }: { group: Group; result: GroupResult }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { units, language } = display
  const face = faceOf(shotFaceId(group), useTargetFaces())
  const { scores, countsTenths } = result
  return (
    <Rows
      title={t('shots.title')}
      // the bulls have names
      most={hasBulls(face) ? 2 : 3}
      heads={['#', ...(scores ? [t('shots.score')] : []), `X (${units.length.symbol})`, `Y (${units.length.symbol})`]}
      rows={group.shots.map((shot, i) => {
        const bull = face && bullOf(face, shot)
        const score = scores?.[i]
        const length = (si: number) => formatQuantity('length', forPlace(display, shot).units, si, language)
        const { counted = none, tenths } = score ? ringTexts(score, countsTenths, display) : {}
        const words = [
          bull && bullName(bull, t),
          bull?.sighter && t('shots.sighter'),
          shot.coldBore && t('shots.coldBore'),
          shot.excluded && t('shots.excluded'),
        ]
        return [
          <Numbered key="n" n={i + 1} words={words} />,
          ...(scores
            ? [
                <span key="score">
                  <b>{counted}</b> {tenths && <small>({tenths})</small>}
                </span>,
              ]
            : []),
          length(shot.x),
          length(shot.y),
        ]
      })}
    />
  )
}

/** All velocities of `group`, which belong to no shot. */
function Speeds({ group }: { group: Group }): ReactElement {
  const t = useText()
  const { units, language } = useSettings().display
  return (
    <Rows
      title={t('velocities.title')}
      most={4}
      heads={['#', `${t('stat.velocity')} (${units.velocity.symbol})`]}
      rows={(group.velocities ?? []).map((r, i) => [
        <Numbered key="n" n={i + 1} words={[r.coldBore && t('shots.coldBore'), r.excluded && t('shots.excluded')]} />,
        formatQuantity('velocity', units, r.velocity, language),
      ])}
    />
  )
}

/** A row for each group, with a column for each value that one of them has. */
function Overview({ session, results }: { session: Session; results: readonly GroupResult[] }): ReactElement {
  const { groups } = session
  const t = useText()
  const { display: d } = useSettings()
  const setupText = useGroupText()
  const columns: { label: string; of: (r: GroupResult) => string | undefined }[] = [
    { label: t('stat.shots'), of: ({ stats }) => `${stats.shotCount}` },
    {
      label: t('stat.score'),
      of: ({ score, countsTenths }) =>
        score && !('issue' in score) ? scoreWords(score, countsTenths, d, t).counted : undefined,
    },
    {
      label: t('stat.extremeSpread'),
      of: ({ stats: { extremeSpread: s, measured } }) => s && shown('length', forSizes(d, measured), s.length),
    },
    {
      label: t('stat.meanRadius'),
      of: ({ stats: { meanRadius: s, measured } }) => s && shown('length', forSizes(d, measured), s.length),
    },
    { label: t('stat.velocity'), of: ({ stats: { velocity: v } }) => v && shown('velocity', d, v.mean) },
    {
      label: t('stat.sd'),
      of: ({ stats: { velocity: v } }) =>
        v?.standardDeviation === undefined ? undefined : shownTo('velocity', d, v.standardDeviation, 1),
    },
  ]
  const used = columns.filter((c) => results.some((r) => c.of(r) !== undefined))
  return (
    <Table verticalSpacing={3} horizontalSpacing={6} className="print-overview">
      <Table.Thead>
        <Table.Tr>
          <Table.Th scope="col">{t('group.title')}</Table.Th>
          {used.map(({ label }) => (
            <Table.Th key={label} scope="col">
              {label}
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {groups.map((g, i) => (
          <Table.Tr key={g.id}>
            <Table.Th scope="row">
              {g.name || t('group.unnamed')}
              <Text size="xs" c="dimmed">
                {setupText(session, g)}
              </Text>
            </Table.Th>
            {used.map(({ label, of }) => {
              const result = results[i]
              return <Table.Td key={label}>{(result && of(result)) ?? none}</Table.Td>
            })}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

/** The results of `groups`, as their screens have them. */
function useResults(session: Session, groups: readonly Group[]): GroupResult[] {
  const [resultOf, suggestions] = [useGroupResult(), useSuggestions()]
  return groups.map((group) => resultOf(session, group, suggestions(session, group).suggested))
}

function SessionPages({ session, title }: { session: Session; title: string }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const setupOf = useGroupSetup()
  const { groups } = session
  const distance = useSessionDistance()(session)
  const results = useResults(session, groups)
  const all = sessionStats(session, undefined, useTargetFaces())
  return (
    <>
      <Head {...{ session, title, distance }} />
      <div className="print-whole">
        <SessionScore session={session} />
      </div>
      {groups.length > 0 && <Overview {...{ session, results }} />}
      <Meaning results={results} />
      {groups.filter((g) => g.velocities?.length).length > 1 && (
        <section className="print-whole">
          <Title order={2} size="h4">
            {t('session.allVelocities')}
          </Title>
          <VelocityStats stats={all} display={display} />
        </section>
      )}
      {groups.map((group, i) => {
        const result = results[i]
        return (
          result && (
            <section key={group.id} className="print-group print-whole">
              <Title order={2} size="h4">
                {group.name || t('group.unnamed')}
              </Title>
              <Text size="sm">{setupOf(session, group)}</Text>
              <div className="print-beside">
                {group.shots.length > 0 && <Target {...{ group, result }} />}
                <Values {...{ group, result }} />
              </div>
            </section>
          )
        )
      })}
    </>
  )
}

function GroupPages(props: { session: Session; group: Group; photo: PhotoOfGroup['photo']; title: string }) {
  const { session, group, photo, title } = props
  const t = useText()
  const setupOf = useGroupSetup()
  const [result] = useResults(session, [group])
  if (!result) return null
  return (
    <>
      <Head session={session} title={title} />
      <section className="print-large">
        <Title order={2} size="h3">
          {group.name || t('group.unnamed')}
        </Title>
        <Text>{setupOf(session, group, true)}</Text>
        <div className="print-beside print-whole">
          {group.shots.length > 0 && <Target {...{ group, result }} />}
          <Values {...{ group, result }} />
        </div>
        <Meaning results={[result]} />
      </section>
      {group.shots.length > 0 && <Shots {...{ group, result }} />}
      {group.velocities?.length ? <Speeds group={group} /> : null}
      {photo && (
        <section className="print-large print-whole">
          <Title order={2} size="h4">
            {t('target.yourPhoto')}
          </Title>
          <Target {...{ group, result, photo }} />
        </section>
      )}
    </>
  )
}

function ComparePages({ chosen }: { chosen: readonly CompareItem[] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { subjects, strays, distance, overlays, failed, note } = useCompared(chosen)
  return (
    <>
      <Title order={1} size="h2">
        {t('nav.compare')}
      </Title>
      {overlays.map(({ label }, i) => (
        <Text key={label} fw={700}>
          <SubjectMark index={i} /> {label}
        </Text>
      ))}
      {failed.map((line) => (
        <Text key={line} fw={700}>
          {line}
        </Text>
      ))}
      <CompareGrid
        {...{ subjects, display, strays, note }}
        onPaper
        picture={
          <section className="print-compared print-whole">
            <Title order={2} size="h4">
              {t('compare.aboutCentre')}
            </Title>
            <TargetView
              label={t('compare.target')}
              display={forCompared(display, subjects)}
              overlays={overlays}
              angleAt={distance}
            />
          </section>
        }
      />
    </>
  )
}

/** The browser prints without the catalogue too: then faces, scores and names are missing. */
function CatalogueMissing(): ReactElement | null {
  const t = useText()
  const { faces, disciplines, cartridges } = useScoring()
  const failed = useCatalogueFailed()
  if (faces && disciplines && cartridges) return null
  return <Text fw={700}>{t(failed ? 'catalogue.notLoaded' : 'loading.shown')}</Text>
}

function Pages({ of, onPhoto }: { of: Printed; onPhoto: boolean }): ReactElement {
  const t = useText()
  const { language } = useSettings().display
  const day = 'session' in of ? dayText(of.session.date, language) : ''
  const title = 'session' in of ? (shownName(of.session) ?? day) : t('nav.compare')
  return createPortal(
    <div className="print-sheet">
      {/* here, so that it is for this page alone */}
      <style>{printCss + pageOf(title === day || day === '' ? title : `${day} · ${title}`)}</style>
      <CatalogueMissing />
      {'chosen' in of && <ComparePages chosen={of.chosen} />}
      {'group' in of && <GroupPages {...of} title={title} photo={onPhoto ? of.photo : undefined} />}
      {'session' in of && !('group' in of) && <SessionPages session={of.session} title={title} />}
      {!('CSSMarginRule' in window) && (
        <Text size="xs" c="dimmed" mt="sm">
          {maker}
        </Text>
      )}
    </div>,
    document.body,
  )
}

/** Whether the page to print is there: from just before the browser takes it to the next touch or key. */
function useOnPaper(): boolean {
  const [isOn, setOn] = useState(false)
  useEffect(() => {
    const before = () => flushSync(() => setOn(true))
    // not `afterprint`: an iPhone fires it while its print window is still open (WebKit bug 245171)
    const after = () => setOn(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('pointerdown', after)
    window.addEventListener('keydown', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('pointerdown', after)
      window.removeEventListener('keydown', after)
    }
  }, [])
  return isOn
}

/** The pages of `of` while they are printed, and the question whether its photo goes with them. */
export function PrintSheet(props: { of: Printed; asking: boolean; onClose: () => void }): ReactElement {
  const { of, asking, onClose } = props
  const t = useText()
  const isOn = useOnPaper()
  const { show, onToggle } = useShown('shotbook.print', ['photo'], [])
  const hasPhoto = 'group' in of && of.photo !== undefined
  const onPhoto = hasPhoto && show.includes('photo')
  return (
    <>
      {/* a photo takes its time to load: with one the page is there before */}
      {(isOn || onPhoto) && <Pages of={of} onPhoto={onPhoto} />}
      <Sheet title={t('print')} opened={asking && hasPhoto} onClose={onClose}>
        <Stack gap="sm" pb="md">
          <Switch label={t('print.photo')} checked={onPhoto} onChange={() => onToggle('photo')} />
          <Button onClick={() => window.print()}>{t('print')}</Button>
        </Stack>
      </Sheet>
    </>
  )
}
