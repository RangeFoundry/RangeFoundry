/** What goes with the set values of a group, as sections for its pickers. */
import { type Fit, findById, fits, type Setup, type SetupPart } from '@rangefoundry/range-catalog'
import { openConditions, shown, useText } from '@rangefoundry/range-ui'
import type { Group, Session } from '@rangefoundry/session-model'
import { useMemo } from 'react'
import { useBook } from './book.tsx'
import { useCartridgeRules, useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'
import { useSettings } from './settings.tsx'
import { setupOf, shotBefore } from './setup.ts'

/** The group whose value is picked; without one, the session's own values. */
export interface Place {
  session: Session
  group?: Group | undefined
}

export interface FitSection {
  title: string
  ids: string[]
  note?: string | undefined
  /** Only the distance links them, which many share: listed after the recent ones. */
  weak: boolean
}

/** The entries for `part` that go with the other values set at `place`, best first, each section saying why. */
export function useFits(part: SetupPart, { session, group }: Place): FitSection[] {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const faces = useTargetFaces()
  const disciplines = useDisciplines()
  const rules = useCartridgeRules()
  // compared as text: a shot added to the group changes no list
  const asked = JSON.stringify({ set: setupOf(session, group), history: shotBefore(file, session) })
  return useMemo(() => {
    const { set, history }: { set: Setup; history: Setup[] } = JSON.parse(asked)
    // a list that is not loaded links nothing: the picker works without it
    const catalog = {
      cartridges: cartridges ?? [],
      faces: faces ?? [],
      disciplines: disciplines ?? [],
      rules: rules ?? [],
    }
    const lists = { cartridgeId: catalog.cartridges, faceId: catalog.faces, disciplineId: catalog.disciplines }
    const name = (p: SetupPart) =>
      p === 'distance'
        ? shown('range', display, set.distance ?? 0)
        : (findById<{ id: string; name: string }>(lists[p], set[p] ?? '')?.name ?? set[p] ?? '')
    const title = ({ reason, by }: Fit) => {
      if (reason === 'rules') return t('setup.allowedBy', { name: name('disciplineId') })
      if (reason === 'limits') return t('setup.calibreFits', { name: name('disciplineId') })
      const all = by.map(name)
      if (reason === 'before') return t('setup.shotBefore', { what: all.join(', ') })
      const distance = by.length > 1 && by.at(-1) === 'distance' ? all.pop() : undefined
      const what = all.join(', ')
      return distance ? t('setup.fitsAt', { what, distance }) : t('setup.fits', { what })
    }
    /** What is left to the rule book, and what of it is known. */
    const noteOf = ({ reason }: Fit) => {
      if (reason === 'rules') return t('setup.bookDecides')
      const rule = catalog.rules.find((r) => r.disciplines.includes(set.disciplineId ?? ''))
      const open = openConditions(rule, t).join('; ')
      return [open && `${open.charAt(0).toLocaleUpperCase(t.language)}${open.slice(1)}.`, t('setup.bookDecides')]
        .filter(Boolean)
        .join(' ')
    }
    const sections = new Map<string, FitSection>()
    for (const fit of fits(part, set, history, catalog)) {
      const key = title(fit)
      const weak = fit.by.every((p) => p === 'distance')
      // a face and a discipline may have one name: one section then
      const note = fit.reason === 'rules' || fit.reason === 'limits' ? noteOf(fit) : undefined
      sections.set(key, { title: key, note, ids: [...(sections.get(key)?.ids ?? []), ...fit.values], weak })
    }
    return [...sections.values()]
  }, [part, asked, display, t, cartridges, faces, disciplines, rules])
}
