/** A group on paper: one page with all that is known of it. */
import { Table, Text, Title } from '@mantine/core'
import { formatQuantity } from '@rangefoundry/locale-format'
import type { TargetFace } from '@rangefoundry/range-catalog'
import {
  aboutText,
  bullName,
  ellipseText,
  forPlace,
  forSizes,
  GroupStats,
  hasBulls,
  PaperTarget,
  paperView,
  RingBars,
  ringTexts,
  scoreWords,
  shown,
  useText,
  VelocityStats,
} from '@rangefoundry/range-ui'
import { type Group, type Reading, type Session, shotFaceId, shotsFired } from '@rangefoundry/session-model'
import { bullOf, readsLow } from '@rangefoundry/session-stats'
import { type ComponentProps, Fragment, type ReactElement, type ReactNode } from 'react'
import { useTargetFaces } from './catalog.ts'
import type { GroupResult } from './group-result.ts'
import type { PhotoOfGroup } from './photos.ts'
import {
  Head,
  heading,
  leastPage,
  type MainValue,
  Note,
  noteHeight,
  onlyTexts,
  row,
  Setup,
  useDrawnWith,
  useGroupValues,
  useResults,
} from './print-parts.tsx'
import { useSettings } from './settings.tsx'
import { faceOf } from './TargetPanel.tsx'

const none = '–'

/** The number or the velocity `text` with its signs: a star for a cold bore, in brackets where it does not count. */
const signed = (text: string, { coldBore, excluded }: Pick<Reading, 'coldBore' | 'excluded'>): string => {
  const own = coldBore ? `${text}*` : text
  return excluded ? `(${own})` : own
}

/** What the signs of `all` mean, small beside their heading, and how many shots missed the paper. */
function Signs(props: { of: readonly Pick<Reading, 'coldBore' | 'excluded'>[]; misses?: number | undefined }) {
  const { of: all, misses = 0 } = props
  const t = useText()
  const signs = [
    all.some((o) => o.coldBore) && `* ${t('shots.coldBore')}`,
    all.some((o) => o.excluded) && `( ) ${t('shots.excluded')}`,
    misses > 0 && t('shots.misses', { n: misses }),
  ]
  return <small>{onlyTexts(signs).join(' · ')}</small>
}

interface OfGroup {
  group: Group
  result: GroupResult
}

/** Gives the score of a group, or without one its size. */
function useMainValue(): (result: GroupResult) => MainValue | undefined {
  const t = useText()
  const { display } = useSettings()
  return (result) => {
    const { score, stats } = result
    if (score && !('issue' in score)) {
      const { counted, tenths, inner } = scoreWords(score, result, display, t)
      return { value: counted, of: [t('stat.score'), tenths, inner] }
    }
    const { extremeSpread: size, measured, estimated } = stats
    const value = size && aboutText(shown('length', forSizes(display, measured), size.length), estimated)
    return value === undefined ? undefined : { value, of: [t('stat.extremeSpread')] }
  }
}

/** All values of a group; the signs on the target stand beside theirs, see print.css. */
function Values({ group, result, more }: OfGroup & { more: ReactNode }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { stats, countsTenths, open, bars } = result
  // on screen the words for these ask for a value
  const asks = result.score && 'issue' in result.score && !['no-rings', 'ring-marks'].includes(result.score.issue.code)
  const score = asks ? undefined : result.score
  return (
    <div className="print-values">
      {shotsFired(group) === 0 && !group.velocities?.length && <Text size="sm">{t('shots.none')}</Text>}
      {shotsFired(group) > 0 && <GroupStats {...{ stats, score, countsTenths, open, display }} />}
      {bars && <RingBars of={bars} label={t('stat.score')} />}
      {more}
    </div>
  )
}

/** The ellipse of the shots, and the values of the velocities. */
function MoreValues({ group, result: { stats } }: OfGroup): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const ellipse = ellipseText(stats, display, t)
  return (
    <>
      {ellipse && (
        <Text size="sm">
          {t('overlay.sd', { n: 1 })} <b>{ellipse}</b>
        </Text>
      )}
      {group.velocities?.length ? <VelocityStats stats={stats} display={display} /> : null}
    </>
  )
}

/** The room between the margins of an A4 page, and at each side of a cell of the shots, mm. */
const [pageWidth, cellPadding] = [180, 0.35]

/** About how wide `text` is in the table of the shots, mm. */
const widthOf = (text: string) => text.length * 1.87 - (text.match(/[\s.,()]/g) ?? []).length * 0.9

/** The shots of a group in tables beside each other: as many as the page has room for. */
interface ShotTable {
  heads: readonly string[]
  tables: readonly (readonly ReactNode[][])[]
  /** About how wide each of `tables` is, mm. */
  widths: readonly number[]
}

/** `all` in so many `columns`, one after the other. */
function parts<T>(all: readonly T[], columns: number): T[][] {
  const high = Math.ceil(all.length / columns)
  return Array.from({ length: columns }, (_, c) => all.slice(c * high, (c + 1) * high))
}

/** Gives the table of all shots of a group. */
function useShotTable(): (of: OfGroup) => ShotTable {
  const t = useText()
  const { display } = useSettings()
  const faces = useTargetFaces()
  const { units, language } = display
  return ({ group, result: { scores, countsTenths } }) => {
    const face = faceOf(shotFaceId(group), faces)
    const shots = group.shots.map((shot, i) => {
      const length = (si: number) => formatQuantity('length', forPlace(display, shot).units, si, language)
      const bull = face && bullOf(face, shot)
      const score = scores?.[i]
      const words = onlyTexts([bull && bullName(bull, t), bull?.sighter && t('shots.sighter')]).join(', ')
      const { counted = none, tenths = '' } = score ? ringTexts(score, countsTenths, display) : {}
      return {
        n: signed(`${i + 1}`, shot),
        words,
        counted,
        tenths: tenths && `(${tenths})`,
        x: length(shot.x),
        y: length(shot.y),
      }
    })
    const symbol = units.length.symbol
    const heads = ['#', ...(scores ? [t('shots.score')] : []), `X (${symbol})`, `Y (${symbol})`]
    const texts = shots.map((s) => [s.n, ...(scores ? [`${s.counted} ${s.tenths}`] : []), s.x, s.y])
    const widthsOf = (columns: number) =>
      parts(texts, columns).map((own) =>
        heads.reduce((mm, head, c) => {
          const widest = Math.max(...[head, ...own.map((cells) => cells[c] ?? '')].map(widthOf))
          return mm + widest + 2 * cellPadding
        }, 0),
      )
    // the bulls have names
    const most = Math.min(hasBulls(face) ? 2 : 4, Math.ceil(shots.length / 5))
    const fits = (columns: number) => widthsOf(columns).reduce((mm, w) => mm + w + 2, 0) <= pageWidth + 2
    const columns = [4, 3, 2].find((n) => n <= most && fits(n)) ?? 1
    const rows = shots.map(({ n, words, counted, tenths, x, y }): ReactNode[] => [
      <Fragment key="n">
        {n} <small>{words}</small>
      </Fragment>,
      ...(scores
        ? [
            <Fragment key="score">
              <b>{counted}</b> {tenths && <small>{tenths}</small>}
            </Fragment>,
          ]
        : []),
      x,
      y,
    ])
    return { heads, tables: parts(rows, columns), widths: widthsOf(columns) }
  }
}

/** All shots of a group. */
function Shots({ heads, tables, widths, group }: ShotTable & { group: Group }): ReactElement {
  const t = useText()
  const spare = pageWidth - widths.reduce((mm, w) => mm + w, 0)
  // a single one is no wider than a half
  const tracks = [...widths, ...(tables.length === 1 ? [80] : [])]
  return (
    <section>
      <Title order={2}>
        {t('shots.title')} <Signs of={group.shots} misses={group.misses} />
      </Title>
      <div
        className="print-columns"
        style={{
          columnGap: `${Math.min(spare / (tracks.length - 1), 5)}mm`,
          gridTemplateColumns: tracks.map((w) => `minmax(0, ${w}fr)`).join(' '),
        }}
      >
        {tables.map((rows, c) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a part of the table has nothing but its place
          <Table key={c}>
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
              {rows.map((cells, i) => (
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

/** So many velocities stand in a row. */
const speedsAcross = 12

/** All velocities of `group`, which belong to no shot, in the order they were fired. */
function Speeds({ group: { velocities = [] } }: { group: Group }): ReactElement {
  const t = useText()
  const { units, language } = useSettings().display
  return (
    <section>
      <Title order={2}>
        {t('velocities.title')} ({units.velocity.symbol}) <Signs of={velocities} />
      </Title>
      <ol className="print-speeds" style={{ gridTemplateColumns: `repeat(${speedsAcross}, minmax(0, 1fr))` }}>
        {velocities.map((v, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: velocities have no id; their order is their identity
          <li key={i}>
            <small>{i + 1}</small> {signed(formatQuantity('velocity', units, v.velocity, language), v)}
          </li>
        ))}
      </ol>
    </section>
  )
}

/** What the words of the values mean. */
function Meaning({ stats }: Pick<GroupResult, 'stats'>): ReactElement | null {
  const t = useText()
  const texts = onlyTexts([stats.cep && t('stat.cepMeaning'), readsLow(stats.shotCount) && t('stat.readsLow')])
  if (texts.length === 0) return null
  return (
    <Text size="xs" mt={4}>
      {texts.join(' ')}
    </Text>
  )
}

/** How wide the pictures get, mm: as wide as they may be where all of it stays on one page of the paper with the least room, that of a phone; the shots and the velocities need theirs first. Beside two small ones there is room for `MoreValues`: `isBeside`. */
function pictureSize({ group, session, hasPhoto, high, hasBars }: OfPage & { high: number; hasBars: boolean }) {
  const { shots, velocities = [] } = group
  const speeds = Math.ceil(velocities.length / speedsAcross)
  const below = [
    shots.length > 0 ? heading + high * 4.1 : 0,
    speeds > 0 ? heading + speeds * row : 0,
    noteHeight(session),
    // with a weapon or ammunition the setup may need another line
    group.weaponId === undefined ? 0 : row,
    group.ammunitionId === undefined ? 0 : row,
    hasPhoto && hasBars ? 16 : 0,
  ].reduce((sum, mm) => sum + mm, 0)
  const room = leastPage - below
  // beside them the head, the setup and what the values mean; two pictures have the values below them too
  if (!hasPhoto) return { size: Math.min(Math.max(room - 36, 70), 115), isBeside: false }
  const isBeside = speeds > 0 && room - 66 < 57
  return { size: isBeside ? Math.min(Math.max(room - 69, 42), 57) : Math.min(Math.max(room - 66, 50), 87), isBeside }
}

interface OfPage {
  session: Session
  group: Group
  hasPhoto: boolean
}

/** The target and the same part of the photo, as far as there are any. */
function Pictures(props: {
  target: Omit<ComponentProps<typeof PaperTarget>, 'label'>
  face: TargetFace | undefined
  photo: PhotoOfGroup['photo']
  beside: ReactNode
}): ReactElement | null {
  const { target, face, photo, beside } = props
  const t = useText()
  const hasShots = target.shots.length > 0
  if (!hasShots && !photo) return null
  return (
    <div className="print-pictures">
      {hasShots && <PaperTarget {...target} label={t('target.drawn')} face={face} />}
      {photo && <PaperTarget {...target} label={t('target.yourPhoto')} photo={photo} />}
      {beside && <div className="print-values">{beside}</div>}
    </div>
  )
}

export function GroupPages(props: {
  session: Session
  group: Group
  photo: PhotoOfGroup['photo']
  /** The name of the session, or its date. */
  title: string
  withLoad: boolean
}): ReactElement | null {
  const { session, group, photo, title } = props
  const t = useText()
  const { display } = useSettings()
  const [result] = useResults(session, [group])
  const mainOf = useMainValue()
  const drawnWith = useDrawnWith()
  const valuesOf = useGroupValues(props.withLoad)
  const tableOf = useShotTable()
  if (!result) return null
  const { face, hole } = drawnWith(group, result)
  const table = tableOf({ group, result })
  const { size, isBeside } = pictureSize({
    session,
    group,
    hasPhoto: photo !== undefined,
    high: table.tables[0]?.length ?? 0,
    hasBars: result.bars !== undefined,
  })
  const hasSpeeds = (group.velocities?.length ?? 0) > 0
  const more = <MoreValues {...{ group, result }} />
  const target = {
    display,
    shots: group.shots,
    stats: result.stats,
    hole,
    view: paperView([group], { face, hole, photo }),
    size,
  }
  return (
    <>
      <Head session={session} title={group.name || t('group.unnamed')} name={title} main={mainOf(result)} />
      <Setup of={valuesOf(session, group)} />
      <div className="print-group" data-photo={photo !== undefined || undefined}>
        <Pictures {...{ target, face, photo }} beside={isBeside && more} />
        <Values {...{ group, result }} more={!isBeside && more} />
      </div>
      <Note session={session} />
      {group.shots.length > 0 && <Shots {...table} group={group} />}
      {hasSpeeds && <Speeds group={group} />}
      <Meaning stats={result.stats} />
    </>
  )
}
