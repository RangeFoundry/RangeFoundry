/** What goes on paper in place of the screen: a session, a group, a comparison or the results of a discipline, complete, with nothing to tap. */
import { Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { CompareGrid, forCompared, SubjectMark, TargetView, useText } from '@rangefoundry/range-ui'
import type { CompareItem } from '@rangefoundry/session-compare'
import { type Group, type Session, setupKeys, shownName } from '@rangefoundry/session-model'
import type { ReactElement, ReactNode } from 'react'
import { useCatalogueFailed } from './catalog.ts'
import { useCompared } from './compared.ts'
import { GroupPages } from './PrintGroup.tsx'
import { SessionPages } from './PrintSession.tsx'
import type { PhotoOfGroup } from './photos.ts'
import { PrintPage, useOnPaper } from './print-page.tsx'
import { onlyTexts, useGroupValues } from './print-parts.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'

export type Printed =
  | { session: Session }
  | { session: Session; group: Group; photo: PhotoOfGroup['photo'] }
  | { chosen: readonly CompareItem[] }
  /** Pages that a screen makes itself. */
  | { title: string; pages: ReactNode }

function ComparePages({ chosen }: { chosen: readonly CompareItem[] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { subjects, strays, distance, overlays, failed, note } = useCompared(chosen)
  const valuesOf = useGroupValues()
  /** What the groups of a pick were shot with, each value once. */
  const setupOf = ({ session, groups }: CompareItem) => {
    const all = groups.map((g) => valuesOf(session, g))
    return onlyTexts(setupKeys.map((key) => onlyTexts([...new Set(all.map((v) => v[key]))]).join(', '))).join(' · ')
  }
  return (
    <div className="print-compare">
      <Title order={1}>{t('nav.compare')}</Title>
      {chosen.map((item, i) => (
        <div key={item.id} className="print-pick">
          <SubjectMark index={i} />
          <Text>
            <b>{overlays[i]?.label}</b>
            <small>{setupOf(item)}</small>
          </Text>
        </div>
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

/** The browser prints without the catalogue too: then faces, scores and names are missing. */
function CatalogueMissing(): ReactElement | null {
  const t = useText()
  const { faces, disciplines, cartridges } = useScoring()
  const failed = useCatalogueFailed()
  if (faces && disciplines && cartridges) return null
  return <Text fw={700}>{t(failed ? 'catalogue.notLoaded' : 'loading.shown')}</Text>
}

function Pages({ of }: { of: Printed }): ReactElement {
  const t = useText()
  const { language } = useSettings().display
  const day = 'session' in of ? dayText(of.session.date, language) : ''
  const ofScreen = 'pages' in of ? of.title : t('nav.compare')
  const title = 'session' in of ? (shownName(of.session) ?? day) : ofScreen
  const name = 'group' in of ? of.group.name || t('group.unnamed') : title
  return (
    <PrintPage foot={name === day || day === '' ? name : `${name} · ${day}`}>
      <CatalogueMissing />
      {'pages' in of && of.pages}
      {'chosen' in of && <ComparePages chosen={of.chosen} />}
      {'group' in of && <GroupPages {...of} title={title} />}
      {'session' in of && !('group' in of) && <SessionPages session={of.session} title={title} />}
    </PrintPage>
  )
}

/** The pages of `of` while they are printed. Those with a photo are there before: it takes its time to load, and the print command of the browser waits for nothing. */
export function PrintSheet({ of }: { of: Printed }): ReactElement | null {
  const isOn = useOnPaper()
  return isOn || ('group' in of && of.photo) ? <Pages of={of} /> : null
}
