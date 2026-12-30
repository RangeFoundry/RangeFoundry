/** What goes on paper in place of the screen: a session, a group, a comparison or the results of a discipline, complete, with nothing to tap. */
import { Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { CompareGrid, forCompared, SubjectMark, TargetView, useText } from '@rangefoundry/range-ui'
import type { CompareItem } from '@rangefoundry/session-compare'
import { type Group, type Session, setupKeys, shownName, testOf } from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useLayoutEffect } from 'react'
import { useBook } from './book.tsx'
import { useLoadDifferenceText } from './ComparePicker.tsx'
import { useCompared } from './compared.ts'
import { GroupPages } from './PrintGroup.tsx'
import { SessionPages } from './PrintSession.tsx'
import { TestPages } from './PrintTest.tsx'
import type { PhotoOfGroup } from './photos.ts'
import { itemWithoutLoads, withoutLoads } from './print-load.tsx'
import { PrintPage, useOnPaper } from './print-page.tsx'
import { onlyTexts, useGroupValues } from './print-parts.tsx'
import { useSettings } from './settings.tsx'
import { maker } from './ui.tsx'

export { hasLoad, PrintQuestion } from './print-load.tsx'

export type Printed =
  | { session: Session }
  | { session: Session; group: Group; photo: PhotoOfGroup['photo'] }
  | { chosen: readonly CompareItem[] }
  /** Pages that a screen makes itself. */
  | { title: string; pages: ReactNode }

function ComparePages({ chosen }: { chosen: readonly CompareItem[] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { file } = useBook()
  const items = chosen.map((item) => itemWithoutLoads(file, item, t))
  const { subjects, strays, distance, overlays, failed, note } = useCompared(items)
  const valuesOf = useGroupValues()
  const difference = useLoadDifferenceText(true)(chosen)
  /** What the groups of a pick were shot with, each value once. */
  const setupOf = ({ session, groups }: CompareItem) => {
    const all = groups.map((g) => valuesOf(session, g))
    return onlyTexts(setupKeys.map((key) => onlyTexts([...new Set(all.map((v) => v[key]))]).join(', '))).join(' · ')
  }
  return (
    <div className="print-compare">
      <Title order={1}>{t('nav.compare')}</Title>
      {items.map((item, i) => (
        <div key={item.id} className="print-pick">
          <SubjectMark index={i} />
          <Text>
            <b>{overlays[i]?.label}</b>
            <small>{setupOf(item)}</small>
          </Text>
        </div>
      ))}
      {difference && <Text fw={700}>{difference}</Text>}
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
            <Title order={2}>{t('compare.aboutCentre')}</Title>
            <TargetView
              label={t('compare.target')}
              display={forCompared(display, subjects)}
              overlays={overlays}
              angleAt={distance}
            />
          </section>
        }
      />
    </div>
  )
}

/** `of` without its loads. What is written on the photo of a ladder may tell one: it goes too once `isOn` paper, and loads before that, for the case that it is wanted. */
function usePlain(isOn: boolean): (of: Printed) => Printed {
  const t = useText()
  const { file } = useBook()
  return (of) => {
    if (!('session' in of)) return of
    const session = withoutLoads(file, of.session, t)
    if (!('group' in of)) return { session }
    const photo = isOn && testOf(session) === 'ladder' ? undefined : of.photo
    return { session, group: session.groups.find((g) => g.id === of.group.id) ?? of.group, photo }
  }
}

/** The pages of a session, or of one of its groups. */
function OwnPages(props: { of: Extract<Printed, { session: Session }>; withLoad: boolean }): ReactElement {
  const { of, withLoad } = props
  const t = useText()
  const { session } = of
  const day = dayText(session.date, useSettings().display.language)
  const test = testOf(session)
  const title = shownName(session) ?? (test ? t(`sheet.${test}`) : day)
  const name = 'group' in of ? of.group.name || t('group.unnamed') : title
  const Whole = test ? TestPages : SessionPages
  return (
    <PrintPage foot={name === day ? name : `${name} · ${day}`}>
      {'group' in of ? <GroupPages {...of} {...{ title, withLoad }} /> : <Whole {...{ session, title, withLoad }} />}
    </PrintPage>
  )
}

function Pages({ of, withLoad }: { of: Printed; withLoad: boolean }): ReactElement {
  const t = useText()
  if ('session' in of) return <OwnPages {...{ of, withLoad }} />
  return 'pages' in of ? (
    <PrintPage foot={of.title}>{of.pages}</PrintPage>
  ) : (
    <PrintPage foot={t('nav.compare')}>
      <ComparePages chosen={of.chosen} />
    </PrintPage>
  )
}

/** Names the tab while it is printed: the browser may print that, and names the file by it. */
function usePaperTitle(title: string | undefined): void {
  useLayoutEffect(() => {
    const before = document.title
    if (title) document.title = `${title}, ${maker}`
    return () => {
      if (title) document.title = before
    }
  }, [title])
}

/** The pages of `of` while they are printed. Those with a photo are there before: it takes its time to load, and the print command of the browser waits for nothing. */
export function PrintSheet({ of }: { of: Printed }): ReactElement | null {
  const isOn = useOnPaper()
  const { withLoad } = isOn || { withLoad: false }
  const plain = usePlain(isOn !== false)
  const isThere = isOn || ('group' in of && of.photo)
  const printed = !isThere || withLoad ? of : plain(of)
  // that of a ladder may tell a load
  const isLadder = isOn && 'session' in printed && testOf(printed.session) === 'ladder'
  usePaperTitle(isLadder ? shownName(printed.session) : undefined)
  return isThere ? <Pages of={printed} withLoad={withLoad} /> : null
}
