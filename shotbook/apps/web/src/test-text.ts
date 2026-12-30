/** What a load ladder or an ammunition test is, in words. */
import { type Display, onlySighters, type TestWords } from '@rangefoundry/range-ui'
import { type Session, type ShotbookFile, testOf } from '@rangefoundry/session-model'
import { type Faces, faceOf, groupStats, loadOf, variedIn } from '@rangefoundry/session-stats'
import { addEnglish, enTest, type Translate } from '@rangefoundry/shotbook-texts'
import { amountsIn } from './amounts.ts'
import { ammunitionUnits } from './load-text.ts'

addEnglish(enTest)

/** "Load ladder", "1.0 to 1.4 gr" and "5 loads", or "Ammunition test" and "5 kinds"; undefined for a session that is neither. Groups of sighting shots only, by the `faces` once they are loaded, are no part of the test. */
export function testText(
  file: ShotbookFile,
  session: Session,
  { display, faces }: { display: Display; faces: Faces | undefined },
  t: Translate,
): TestWords | undefined {
  const test = testOf(session)
  if (!test) return undefined
  const groups = session.groups.filter((g) => !onlySighters(groupStats(g, undefined, faceOf(g, faces)), t))
  const name = t(`sheet.${test}`)
  const all = t('count.groups', { n: session.groups.length })
  if (test === 'ammunition') {
    const kinds = new Set(groups.flatMap((g) => (g.ammunitionId === undefined ? [] : [`${g.ammunitionId} ${g.lot}`])))
    const count = kinds.size === groups.length ? '' : all
    return { name, about: kinds.size > 0 ? t('count.kinds', { n: kinds.size }) : '', count }
  }
  const key = variedIn({ ...session, groups })
  const loads = groups.flatMap((g) => loadOf(file, g, key) ?? [])
  const { texts, unit } = amountsIn([Math.min(...loads), Math.max(...loads)], ammunitionUnits(display)[key], t.language)
  const [from = '', to = ''] = texts
  const range = from === to ? from : t('test.range', { from, to })
  const isEach = new Set(loads).size === groups.length
  return {
    name,
    about: loads.length > 0 ? `${range} ${unit}` : '',
    count: isEach ? t('count.loads', { n: groups.length }) : all,
  }
}
