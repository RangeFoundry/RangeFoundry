/** What is not confirmed yet on the targets of a session, in one box: what it is, where it comes from, the score with it, and one button for all. */
import { Button, Paper, Stack, Text, Title } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { colon, outOf, resultNames, soFar, useText } from '@rangefoundry/range-ui'
import {
  type Group,
  type Session,
  type Setup,
  type SetupKey,
  setupKeys,
  withSession,
  withSetup,
} from '@rangefoundry/session-model'
import { isMeasured, sessionResults } from '@rangefoundry/session-stats'
import { addEnglish, enBatch } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type ReactElement, useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { useCartridgeRules } from './catalog.ts'
import { focusTitle } from './focus-title.ts'
import { against, type OpenValues as Open, openValues, type Reason, withOpenSet, withRowsSet } from './open-values.ts'
import { sizeText } from './photo/size-text.ts'
import { bulletsOf } from './photos.ts'
import { DistancePicker, FacePicker } from './SetupBar.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { useNotSet } from './setup-marks.tsx'
import { useSetupText, useSetupValues } from './setup-text.ts'
import { AnchorLink, wrapping } from './ui.tsx'

addEnglish(enBatch)

/** What the kept photos say of the bullet, for the targets without a cartridge; undefined until those of all of them are read, also of one that has just come back. */
export function useBullets({ id, groups }: Session): ReadonlyMap<string, number> | undefined {
  const asked = groups.filter((g) => g.cartridgeId === undefined && g.shots.some(isMeasured))
  const [known, setKnown] = useState<{ ids: ReadonlySet<string>; bullets: ReadonlyMap<string, number> }>()
  const read = useEffectEvent(async () => {
    const ids = new Set(asked.map((g) => g.id))
    try {
      return { ids, bullets: await bulletsOf(id, asked) }
    } catch (e) {
      console.error(e)
      return { ids, bullets: new Map<string, number>() }
    }
  })
  const key = asked.map((g) => g.id).join(' ')
  useEffect(() => {
    let isWanted = key !== ''
    if (isWanted) void read().then((found) => isWanted && setKnown(found))
    return () => {
      isWanted = false
    }
  }, [key])
  return asked.every((g) => known?.ids.has(g.id)) ? (known?.bullets ?? new Map()) : undefined
}

/** The names of `groups`, "Group 5, Group 6 and Group 7". */
function useNames(): (groups: readonly Group[]) => string {
  const t = useText()
  return (groups) => new Intl.ListFormat(t.language).format(groups.map((g) => g.name || t('group.unnamed')))
}

/** Each source with its values: what the button sets, in full. */
function Row({ row: { groups, suggested, from } }: { row: Open['rows'][number] }): ReactElement {
  const [namesOf, textOf, notSet] = [useNames(), useSetupText(), useNotSet()]
  const bySource = Map.groupBy(
    // the face first, which is on the target itself
    (['faceId', ...setupKeys] as const).filter((key, i, all) => suggested[key] !== undefined && all.indexOf(key) === i),
    (key) => notSet(from[key]),
  )
  return (
    <div>
      <Text size="sm">{namesOf(groups)}</Text>
      {[...bySource].map(([source, keys]) => (
        <div key={source}>
          <Text size="sm" fw={700} style={{ overflowWrap: 'anywhere' }}>
            {textOf(Object.fromEntries(keys.map((key) => [key, suggested[key]])))}
          </Text>
          <Text size="xs" c="dimmed">
            {source}
          </Text>
        </div>
      ))}
    </div>
  )
}

const labels = { cartridgeId: 'setup.cartridge', faceId: 'setup.face', distance: 'setup.distance' } as const

/** A value nothing says, and its picker for all the targets that lack it. */
function Missing(props: {
  session: Session
  of: Open['missing'][number]
  onPick: (value: string | number | undefined) => void
}): ReactElement {
  const { session, of, onPick } = props
  const { key, groups } = of
  const t = useText()
  const namesOf = useNames()
  const place = { session, group: groups[0] }
  const shared = { place, value: undefined }
  return (
    <div>
      <Text size="sm">{namesOf(groups)}</Text>
      <Text size="sm" fw={700} mb={4}>
        {[t(labels[key]), t('setup.notGiven')].join(colon(t))}
      </Text>
      {key === 'cartridgeId' && <CartridgePicker {...shared} action={t('score.chooseCartridge')} onChange={onPick} />}
      {key === 'faceId' && <FacePicker {...shared} action={t('score.chooseFace')} onChange={onPick} />}
      {key === 'distance' && (
        <DistancePicker {...shared} suggestion={undefined} action={t('score.setDistance')} onChange={onPick} />
      )}
    </div>
  )
}

/** Gives why a target is left out, in words. */
export function useReason(): (why: Reason) => string {
  const t = useText()
  const { display } = useSettings()
  const valuesOf = useSetupValues()
  return (why) => {
    if (why === 'offFace') return t('setup.offFace')
    if (why === 'cleared') return [t('setup.face'), t('setup.notGiven')].join(colon(t))
    const { bullet, stated, cartridgeId } = why
    return t(bullet < stated ? 'photo.size.smaller' : 'photo.size.larger', {
      size: sizeText(display, bullet),
      stated: valuesOf({ cartridgeId }).cartridgeId ?? cartridgeId,
    })
  }
}

const nameIn = (all: readonly { id: string; name: string }[]) => (id: string) => findById(all, id)?.name ?? id

/** The score of `session` as it will be, by discipline where it has several. */
function useScoreText(): (session: Session) => string {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const { faces, disciplines, cartridges } = useScoring()
  return (session) => {
    if (!faces || !disciplines) return ''
    const { results } = sessionResults(
      withSession(file, session.id, () => session),
      session,
      { faces, disciplines, cartridges },
    )
    const names = resultNames(results, { disciplineName: nameIn(disciplines), faceName: nameIn(faces) }, t)
    return results
      .map((r, i) => {
        const score = [outOf(r, display, t), soFar(r, t)].filter(Boolean).join(' · ')
        return results.length > 1 ? `${names[i]}${colon(t)}${score}` : score
      })
      .join('; ')
  }
}

/** What is open on the targets of `session`, once the catalogue and the kept photos are read; nothing of the values `without`, which are offered beside it. */
function useOpen(session: Session, bullets: ReadonlyMap<string, number> | undefined, without: readonly SetupKey[]) {
  const { file } = useBook()
  const { cartridges, faces, disciplines } = useScoring()
  const rules = useCartridgeRules()
  return useMemo(() => {
    const catalog = cartridges && faces && disciplines && rules && { cartridges, faces, disciplines, rules }
    if (!catalog || !bullets) return null
    return {
      ...openValues(file, session, catalog, { bullets, without }),
      /** Whether the holes of a target speak against a cartridge. */
      isAgainst: ({ id }: Group, cartridgeId: string) => against(bullets.get(id), cartridgeId, catalog) !== undefined,
    }
  }, [file, session, cartridges, faces, disciplines, rules, bullets, without])
}

/** The targets that no button here sets, each with the reason, and the way to it. */
function LeftOut({ session, of }: { session: Session; of: Open['leftOut'] }): ReactElement | null {
  const t = useText()
  const reasonOf = useReason()
  if (of.length === 0) return null
  return (
    <div>
      <Text size="sm" fw={700}>
        {t('session.openNot')}
      </Text>
      {of.map(({ group, why }) => (
        <div key={group.id}>
          <Text size="sm" className="link-line">
            <AnchorLink to="/sessions/$sessionId/groups/$groupId" params={{ sessionId: session.id, groupId: group.id }}>
              {group.name || t('group.unnamed')}
            </AnchorLink>
          </Text>
          <Text size="sm">{reasonOf(why)}</Text>
        </div>
      ))}
    </div>
  )
}

/** What {@link useOpen} finds, and how to set it, with one Undo. */
export function useOpenValues(...of: Parameters<typeof useOpen>) {
  const [session] = of
  const t = useText()
  const { update } = useBook()
  const open = useOpen(...of)
  if (!open) return null
  const { isAgainst } = open
  const set = (n: number, edit: (s: Session) => Session) => {
    // what was tapped goes with what is open
    focusTitle()
    update((f) => withSession(f, session.id, edit), {
      text: n > 0 ? t('session.openSet', { n }) : t('session.openNone'),
      action: t('undo'),
      focus: focusTitle,
    })
  }
  const pick = ({ key, groups }: Open['missing'][number], value: string | number | undefined) => {
    if (value === undefined) return
    const id = key === 'cartridgeId' ? String(value) : undefined
    const values: Setup = typeof value === 'number' ? { distance: si<'length'>(value) } : { [key]: value }
    // where the holes speak against the cartridge it is not set: the target is then named with the reason
    const its = groups.filter((g) => id === undefined || !isAgainst(g, id))
    set(its.length, (s) => {
      const next = withOpenSet(s, new Set(its.map((g) => g.id)), values)
      return id !== undefined && next.cartridgeId === undefined ? withSetup(next, { cartridgeId: id }) : next
    })
  }
  return { ...open, set, pick }
}

export function OpenValues(props: {
  session: Session
  open: NonNullable<ReturnType<typeof useOpenValues>>
}): ReactElement | null {
  const { session, open } = props
  const t = useText()
  const scoreOf = useScoreText()
  const { rows, missing, leftOut, set, pick } = open
  if (rows.length + missing.length + leftOut.length === 0) return null
  const n = rows.reduce((sum, { groups }) => sum + groups.length, 0)
  const score = n > 0 ? scoreOf(withRowsSet(session, rows)) : ''
  return (
    // the look of a suggestion
    <Paper
      p="xs"
      component="section"
      aria-label={t('session.open')}
      style={{ outline: '1px dashed var(--mantine-color-dimmed)', outlineOffset: -1 }}
    >
      <Stack gap="xs">
        <Title order={2} size="sm">
          {t('session.open')}
        </Title>
        {rows.map((row) => (
          <Row key={row.groups[0]?.id} row={row} />
        ))}
        {score && <Text size="sm">{t('session.openWith', { score })}</Text>}
        {n > 0 && (
          <Button {...wrapping} onClick={() => set(n, (s) => withRowsSet(s, rows))}>
            {t('session.openConfirm', { n })}
          </Button>
        )}
        {missing.map((of) => (
          <Missing key={of.key} session={session} of={of} onPick={(value) => pick(of, value)} />
        ))}
        <LeftOut session={session} of={leftOut} />
      </Stack>
    </Paper>
  )
}
