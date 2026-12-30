/** The groups of a session, one tap from each other: a strip, and a list beside the target where there is room. */
import { Text, VisuallyHidden } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { aboutText, forSizes, scoreTexts, shown, TargetThumb, useText } from '@rangefoundry/range-ui'
import type { Session } from '@rangefoundry/session-model'
import { cartridgeOpen, groupTotal, sessionStats } from '@rangefoundry/session-stats'
import { useRouter } from '@tanstack/react-router'
import { type ReactElement, type RefObject, useEffect, useRef } from 'react'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { AnchorLink } from './ui.tsx'

/** A list that scrolls, with the entry of `id`, the one on the screen, in view: also as the last of many, whatever way led to it, and when it gets higher. */
export function useCurrentInView(id: string | undefined): RefObject<HTMLUListElement | null> {
  const list = useRef<HTMLUListElement>(null)
  const router = useRouter()
  useEffect(() => {
    const show = () => {
      const strip = list.current
      const now = id && strip?.querySelector<HTMLElement>('[aria-current]')
      if (!strip || !now) return
      strip.scrollLeft = now.offsetLeft - (strip.clientWidth - now.offsetWidth) / 2
      strip.scrollTop = now.offsetTop - (strip.clientHeight - now.offsetHeight) / 2
    }
    show()
    // its values come with the shots
    const sized = new ResizeObserver(show)
    const now = list.current?.querySelector('[aria-current]')
    if (now) sized.observe(now)
    // the router sets the strip back to where it was when this address was left
    const stop = router.subscribe('onRendered', show)
    return () => {
      sized.disconnect()
      stop()
    }
  }, [id, router])
  return list
}

/** Nothing for a single group; `groupId` is the one on the screen. */
export function GroupNav({ session, groupId }: { session: Session; groupId: string }): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const { file } = useBook()
  const records = useScoring()
  const { faces } = records
  const list = useCurrentInView(groupId)
  const { id: sessionId, groups } = session
  if (groups.length < 2) return null
  const stats = sessionStats(session, undefined, faces).groups
  return (
    <nav className="group-nav" aria-label={t('session.groups')}>
      <ul ref={list}>
        <li>
          <AnchorLink to="/sessions/$sessionId" params={{ sessionId }}>
            {t('session.all')}
          </AnchorLink>
        </li>
        {groups.map((g, i) => {
          const { extremeSpread: size, measured, estimated } = stats[i] ?? {}
          const total = groupTotal(g, records)
          return (
            <li key={g.id}>
              <AnchorLink
                to="/sessions/$sessionId/groups/$groupId"
                params={{ sessionId, groupId: g.id }}
                aria-current={g.id === groupId ? 'page' : undefined}
              >
                <TargetThumb face={findById(faces ?? [], g.faceId ?? '')} shots={g.shots.filter((s) => !s.excluded)} />
                <span>
                  <Text span truncate fw={700}>
                    {g.name || t('group.unnamed')}
                  </Text>{' '}
                  <span className="group-values">
                    {total && (
                      <Text span fw={cartridgeOpen(file, session, g, records) ? 400 : 700}>
                        <VisuallyHidden component="span">{t('stat.score')} </VisuallyHidden>
                        {aboutText(scoreTexts(total, display).counted, total.countsTenths && estimated)}
                      </Text>
                    )}{' '}
                    {size && (
                      <Text span size="xs" c="dimmed">
                        {aboutText(shown('length', forSizes(display, measured), size.length), estimated)}
                      </Text>
                    )}
                  </span>
                </span>
              </AnchorLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
