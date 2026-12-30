/** The list of sessions on paper: a table with a row for each, or one for each of its results. */
import { Table, Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import {
  bestSize,
  type Display,
  ofProgramme,
  outOf,
  resultName,
  scoreTexts,
  shown,
  sizesOf,
  soFar,
  useText,
} from '@rangefoundry/range-ui'
import { newestOf, type Session, shotsFired, shownName, testOf } from '@rangefoundry/session-model'
import { faceOpen } from '@rangefoundry/session-stats'
import { addEnglish, enTest, type Translate } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { useSessionResults } from './catalog.ts'
import { withoutLoads } from './print-load.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'

addEnglish(enTest)

const none = '–'

/** Each of `names` that is there, once. */
const each = (names: readonly (string | undefined)[]) => [...new Set(names.filter(Boolean))].join(', ')

/** The name of a record; a sign for it while the records are not there. */
const nameIn = (all: readonly { id: string; name: string }[] | undefined) => (id: string | undefined) =>
  id && (all ? (findById(all, id)?.name ?? id) : '…')

interface Line {
  /** The discipline, or the target faces where there is none. */
  what: string
  score?: string | undefined
  /** Its tenths, and how many shots of the programme there are where that is not all. */
  about?: (string | undefined)[]
  /** In how many of the groups there are scores, where not in all, and whether the cartridge is open. */
  some?: string | undefined
}

/** Gives the results of a session, one in a line, and in a last one what its groups without a score were shot for. */
function useLines(): (session: Session, display: Display, t: Translate) => Line[] {
  const { file } = useBook()
  const { faces, disciplines, cartridges } = useScoring()
  const resultsOf = useSessionResults()
  const [disciplineName, faceName] = [nameIn(disciplines), nameIn(faces)]
  return (session, display, t) => {
    const test = testOf(session)
    if (test) return [{ what: t(`sheet.${test}`) }]
    const {
      results,
      scored: n,
      groups: all,
      waiting,
    } = (faces && resultsOf?.(file, session, { faces, disciplines, cartridges })) ?? {
      results: [],
      scored: 0,
      groups: 0,
      waiting: 0,
    }
    const inSome = n + waiting < all ? t('sessions.scoreIn', { n, all }) : undefined
    const lines = results.map((r, i): Line => {
      const name = disciplineName(r.disciplineId)
      const tenths = r.score && scoreTexts(r.score, display).tenths
      return {
        what:
          name === undefined ? each(r.stages.map((s) => faceName(s.faceId))) : resultName(name, r, results, faceName),
        score: outOf(r, display, t),
        about: [
          tenths && `${tenths} ${t('score.inTenths')}`,
          soFar(r, t) ?? (r.state === 'complete' ? undefined : ofProgramme(r, t)),
        ],
        some: [i === 0 && inSome, r.cartridgeOpen && t('score.cartridgeOpen')].filter(Boolean).join(' · '),
      }
    })
    const scored = new Set(results.flatMap((r) => r.stages.flatMap((s) => s.groups)))
    const others = session.groups.filter((g) => !scored.has(g.id))
    const named = new Set(lines.map(({ what }) => what))
    const names = others.map((g) => disciplineName(g.disciplineId) ?? faceName(g.faceId))
    const rest = each(names.filter((name) => name && !named.has(name)))
    const some = lines.length === 0 && waiting > 0 ? t('score.waiting', { n: waiting }) : undefined
    return rest || lines.length === 0 ? [...lines, { what: rest || none, some }] : lines
  }
}

/** The first of `of` that is there, and small under it the one after. */
function Two({ of }: { of: readonly (string | undefined)[] }): ReactElement {
  const [first = none, second] = of.filter(Boolean)
  return (
    <>
      {first}
      {second && <small>{second}</small>}
    </>
  )
}

/** One session; what holds for all its lines stands beside the first. */
function SessionRows({ session: s, lines }: { session: Session; lines: readonly Line[] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { faces, cartridges } = useScoring()
  // of a ladder or a test no group stands out
  const best = testOf(s) ? undefined : sizesOf(s, faces).best
  // no name is cut in two
  const cartridge = each(s.groups.map((g) => nameIn(cartridges)(g.cartridgeId)?.replaceAll(' ', '\u00a0')))
  const distance = each(s.groups.map((g) => g.distance && shown('range', display, g.distance)))
  const shared = { rowSpan: lines.length }
  const rows = lines.map(({ what, score = none, about = [], some }, i) => (
    <Table.Tr key={what}>
      {i === 0 && (
        <>
          <Table.Th scope="rowgroup" {...shared}>
            {dayText(s.date, display.language)}
          </Table.Th>
          <Table.Td {...shared}>
            {/* the next column says that it is a ladder */}
            <Two of={[testOf(s) === 'ladder' ? undefined : shownName(s), s.place]} />
          </Table.Td>
        </>
      )}
      <Table.Td>
        <Two of={[what, some]} />
      </Table.Td>
      {i === 0 && (
        <>
          <Table.Td {...shared}>
            <Two of={[cartridge, distance]} />
          </Table.Td>
          <Table.Td className="print-number" {...shared}>
            {s.groups.reduce((n, g) => n + shotsFired(g), 0)}
          </Table.Td>
        </>
      )}
      <Table.Td className="print-number">
        <b>{score}</b>
        {about.map((more) => more && <small key={more}>{more}</small>)}
      </Table.Td>
      {i === 0 && (
        <Table.Td className="print-number" {...shared}>
          {best ? bestSize(best, display) : none}
          {best?.group.smallSample && <small>{t('count.shots', { n: best.group.shotCount })}</small>}
        </Table.Td>
      )}
    </Table.Tr>
  ))
  return (
    <>
      {rows}
      {best && s.groups.some((g) => faceOpen(g, { faces })) && (
        <Table.Tr>
          <Table.Td />
          <Table.Td colSpan={6} className="print-note">
            {t('stat.faceOpen')}
          </Table.Td>
        </Table.Tr>
      )}
    </>
  )
}

/** `sessions`, newest first; with `query` those that it found. */
export function PrintSessions({ sessions, query }: { sessions: readonly Session[]; query: string }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { file } = useBook()
  const linesOf = useLines()
  const found = t('sessions.found', { n: sessions.length, all: file.sessions.length })
  const heads = [
    t('session.date'),
    t('setup.session'),
    t('setup.discipline'),
    [t('setup.cartridge'), t('setup.distance')].join(' · '),
    t('stat.shots'),
    t('stat.score'),
    t('sessions.bestGroup'),
  ]
  return (
    <>
      <Title order={1}>{t('nav.sessions')}</Title>
      {query && (
        <Text size="sm">
          {/* what finds a ladder may be its load */}
          {sessions.some((s) => testOf(s) === 'ladder') ? found : `${t('sessions.search')}: ${query} (${found})`}
        </Text>
      )}
      <Table className="print-list">
        <Table.Thead>
          <Table.Tr>
            {heads.map((head, i) => (
              <Table.Th key={head} scope="col" className={i > 3 ? 'print-number' : undefined}>
                {head}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        {newestOf(sessions.map((s) => withoutLoads(file, s, t))).map((s) => (
          <Table.Tbody key={s.id}>
            <SessionRows session={s} lines={linesOf(s, display, t)} />
            {s.notes?.trim() && (
              <Table.Tr>
                <Table.Td />
                <Table.Td colSpan={6} className="print-note">
                  {s.notes.trim()}
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        ))}
      </Table>
    </>
  )
}
