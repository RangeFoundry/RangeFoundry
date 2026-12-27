/** A group on paper: one page with all that is known of it. */
import { Table, Text, Title } from '@mantine/core'
import { formatQuantity } from '@rangefoundry/locale-format'
import {
  bullName,
  ellipseText,
  forPlace,
  forSizes,
  GroupStats,
  hasBulls,
  PaperTarget,
  paperView,
  ringTexts,
  scoreWords,
  shown,
  useText,
  VelocityStats,
} from '@rangefoundry/range-ui'
import { type Group, type Session, shotFaceId } from '@rangefoundry/session-model'
import { bullOf, readsLow } from '@rangefoundry/session-stats'
import type { ReactElement, ReactNode } from 'react'
import { useTargetFaces } from './catalog.ts'
import type { GroupResult } from './group-result.ts'
import type { PhotoOfGroup } from './photos.ts'
import {
  Head,
  type MainValue,
  Note,
  onlyTexts,
  Setup,
  useDrawnWith,
  useGroupValues,
  useResults,
} from './print-parts.tsx'
import { useSettings } from './settings.tsx'
import { faceOf } from './TargetPanel.tsx'

const none = '–'

interface OfGroup {
  group: Group
  result: GroupResult
}

/** Gives the score of a group, or without one its size. */
function useMainValue(): (result: GroupResult) => MainValue | undefined {
  const t = useText()
  const { display } = useSettings()
  return ({ score, stats, countsTenths }) => {
    if (score && !('issue' in score)) {
      const { counted, tenths, inner } = scoreWords(score, countsTenths, display, t)
      return { value: counted, of: [t('stat.score'), tenths, inner] }
    }
    const { extremeSpread: size, measured } = stats
    return size && { value: shown('length', forSizes(display, measured), size.length), of: [t('stat.extremeSpread')] }
  }
}

/** All values of a group; the signs on the target stand beside theirs, see print.css. */
function Values({ group, result }: OfGroup): ReactElement {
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

/** The number of an entry, and what is special about it. */
const Numbered = ({ n, words }: { n: number; words: readonly string[] }): ReactElement => (
  <>
    <b>{n}</b> <small>{words.join(', ')}</small>
  </>
)

/** How the shots of a group lie in columns beside each other. */
function columnsOf(group: Group, isSheet: boolean) {
  const { length } = group.shots
  const hasWords = group.shots.some((s) => s.coldBore || s.excluded)
  const plain = hasWords ? 3 : 4
  // the bulls have names
  const columns = Math.min(isSheet ? 2 : plain, Math.ceil(length / 5))
  return { columns, high: Math.ceil(length / columns) }
}

/** All shots of `group`. */
function Shots({ group, result }: OfGroup): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { units, language } = display
  const face = faceOf(shotFaceId(group), useTargetFaces())
  const { scores, countsTenths } = result
  const { columns, high } = columnsOf(group, hasBulls(face))
  const heads = ['#', ...(scores ? [t('shots.score')] : []), `X (${units.length.symbol})`, `Y (${units.length.symbol})`]
  const rows = group.shots.map((shot, i): ReactNode[] => {
    const bull = face && bullOf(face, shot)
    const score = scores?.[i]
    const length = (si: number) => formatQuantity('length', forPlace(display, shot).units, si, language)
    const { counted = none, tenths } = score ? ringTexts(score, countsTenths, display) : {}
    const words = onlyTexts([
      bull && bullName(bull, t),
      bull?.sighter && t('shots.sighter'),
      shot.coldBore && t('shots.coldBore'),
      shot.excluded && t('shots.excluded'),
    ])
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
  })
  return (
    <section>
      <Title order={2}>{t('shots.title')}</Title>
      <div className="print-columns" style={{ gridTemplateColumns: `repeat(${Math.max(columns, 2)}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }, (_, c) => (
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

/** So many velocities stand in a row; fewer where one has words. */
const speedsAcross = ({ velocities = [] }: Group) => (velocities.some((v) => v.coldBore || v.excluded) ? 5 : 12)

/** All velocities of `group`, which belong to no shot, in the order they were fired. */
function Speeds({ group }: { group: Group }): ReactElement {
  const t = useText()
  const { units, language } = useSettings().display
  const across = speedsAcross(group)
  return (
    <section>
      <Title order={2}>
        {t('velocities.title')} ({units.velocity.symbol})
      </Title>
      <ol className="print-speeds" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
        {(group.velocities ?? []).map((v, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: velocities have no id; their order is their identity
          <li key={i}>
            <small>{i + 1}</small> {formatQuantity('velocity', units, v.velocity, language)}{' '}
            <small>
              {onlyTexts([v.coldBore && t('shots.coldBore'), v.excluded && t('shots.excluded')]).join(', ')}
            </small>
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

/** How wide the pictures get, mm: as wide as they may be where all of it stays on one page of the paper with the least room, that of a phone, which leaves 236 mm; the shots and the velocities need theirs first. */
function pictureSize({ group, session, hasPhoto, isSheet }: OfPage & { isSheet: boolean }): number {
  const { shots, velocities = [] } = group
  const row = 4.3
  const heading = 10
  const notes = (session.notes ?? '').split('\n').reduce((n, line) => n + Math.ceil(line.length / 110), 0)
  const speeds = Math.ceil(velocities.length / speedsAcross(group))
  const rest = [
    // the head, the setup and what the values mean; those stand under two pictures, and beside one
    hasPhoto ? 66 : 36,
    shots.length > 0 ? heading + columnsOf(group, isSheet).high * row : 0,
    speeds > 0 ? heading + speeds * row : 0,
    session.notes ? heading + notes * row : 0,
  ].reduce((sum, mm) => sum + mm, 0)
  const [least, most] = hasPhoto ? [50, 87] : [80, 115]
  return Math.min(Math.max(236 - rest, least), most)
}

interface OfPage {
  session: Session
  group: Group
  hasPhoto: boolean
}

export function GroupPages(props: {
  session: Session
  group: Group
  photo: PhotoOfGroup['photo']
  /** The name of the session, or its date. */
  title: string
}): ReactElement | null {
  const { session, group, photo, title } = props
  const t = useText()
  const { display } = useSettings()
  const [result] = useResults(session, [group])
  const mainOf = useMainValue()
  const drawnWith = useDrawnWith()
  const valuesOf = useGroupValues()
  if (!result) return null
  const { face, hole } = drawnWith(group, result)
  const size = pictureSize({ session, group, hasPhoto: photo !== undefined, isSheet: hasBulls(face) })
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
        {(group.shots.length > 0 || photo) && (
          <div className="print-pictures">
            {group.shots.length > 0 && <PaperTarget {...target} label={t('target.drawn')} face={face} />}
            {photo && <PaperTarget {...target} label={t('target.yourPhoto')} photo={photo} />}
          </div>
        )}
        <Values {...{ group, result }} />
      </div>
      <Note session={session} />
      {group.shots.length > 0 && <Shots {...{ group, result }} />}
      {group.velocities?.length ? <Speeds group={group} /> : null}
      <Meaning stats={result.stats} />
    </>
  )
}
