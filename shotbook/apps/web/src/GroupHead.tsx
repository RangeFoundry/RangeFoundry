/** The head of the group screen: the way back, the session and the group, Undo and the menu. */
import { Group, Title, VisuallyHidden } from '@mantine/core'
import { dayText, localeOf } from '@rangefoundry/locale-format'
import { UndoButtons, useText } from '@rangefoundry/range-ui'
import { type Session, type Group as ShotGroup, shownName } from '@rangefoundry/session-model'
import type { ReactElement, ReactNode } from 'react'
import type { Action } from './ActionMenu.tsx'
import { GroupMenu } from './GroupMenu.tsx'
import { GroupNav } from './GroupNav.tsx'
import { useGroupLayout } from './layout.ts'
import { useSettings } from './settings.tsx'
import { toolKeys } from './TargetPanel.tsx'
import { AnchorLink, PageHead } from './ui.tsx'
import type { Change, Undo } from './undo.tsx'
import type { Unsaved } from './unsaved.ts'

/** Which of several photos this is, and when it was taken, else the name of its file: who stops knows where. */
function WhichPhoto({ own: { of, rest, taken, start } }: { own: Unsaved }): ReactElement {
  const t = useText()
  const { language } = useSettings().display
  const at = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' } as const
  const name = start instanceof File ? start.name : ''
  return (
    <span className="which-photo">
      <span>{t('photo.batch', { n: of - rest.length, all: of })} ·&nbsp;</span>
      {taken ? (
        <span>{new Date(`${taken}Z`).toLocaleString(localeOf(language), at)}</span>
      ) : (
        <span className="file-name">
          <bdi>{name}</bdi>
        </span>
      )}
    </span>
  )
}

/** The session and its group: in two lines, or in one where the strip below names the group. */
function GroupTitle(props: {
  title: string
  name: string
  hasStrip: boolean
  isUnsaved: boolean
  own: Unsaved | undefined
}): ReactElement {
  const { title, name, hasStrip, isUnsaved, own } = props
  const t = useText()
  return (
    <Title
      order={1}
      size={hasStrip ? 'md' : 'h3'}
      tabIndex={-1}
      className={hasStrip ? 'group-title-line' : 'group-title'}
      miw={0}
    >
      <span>{title}</span>{' '}
      {hasStrip ? (
        <VisuallyHidden component="span">{name}</VisuallyHidden>
      ) : (
        <span>
          {own && own.of > 1 ? (
            // no room for both: it is what tells the photos apart
            <>
              <VisuallyHidden component="span">
                {name} · {t('group.notSaved')}
              </VisuallyHidden>{' '}
              <WhichPhoto own={own} />
            </>
          ) : (
            <>
              {name}
              {isUnsaved && <span className="not-saved"> · {t('group.notSaved')}</span>}
            </>
          )}
        </span>
      )}
    </Title>
  )
}

export function GroupHead(props: {
  session: Session
  group: ShotGroup
  change: Change<Session>
  edit: Change<ShotGroup>
  undo: Undo
  onRemovePhoto: (() => void) | undefined
  picture: ReactElement | undefined
  print: Action | undefined
  /** It is in no file yet. */
  own: Unsaved | undefined
  /** The marks of a photo are to save. */
  isOpen: boolean
  /** What the target shows, where that fits beside the title. */
  look: ReactNode
}): ReactElement {
  const { session, group, change, edit, undo, onRemovePhoto, picture, print, own, isOpen, look } = props
  const t = useText()
  const { display } = useSettings()
  const { side, low } = useGroupLayout()
  const title = shownName(session) ?? dayText(session.date, display.language)
  const name = group.name || t('group.unnamed')
  const from = t('nav.sessions')
  const back = (
    <AnchorLink to="/sessions" {...(low && { 'aria-label': from })}>
      {low ? '‹' : from}
    </AnchorLink>
  )
  // on a phone the strip stands beside the buttons, so the target loses no room to it; an open photo waits to be saved before another group is shown
  const isUnsaved = isOpen || own !== undefined
  const hasStrip = !side && !isUnsaved && session.groups.length > 1
  const { gap, flex } = hasStrip
    ? { gap: '0 var(--mantine-spacing-xs)', flex: '1 1 100%' }
    : { gap: 'sm', flex: '1 1 8rem' }
  return (
    <PageHead
      tight
      title={`${name}, ${title}`}
      back={low || hasStrip ? undefined : back}
      heading={
        // the buttons stay beside a long name; large text on a small phone puts them below it
        <Group gap={gap} justify="space-between" flex={1} miw={0}>
          <Group gap="xs" wrap="nowrap" flex={flex} miw={0}>
            {low && <span className="link-line back-sign">{back}</span>}
            {hasStrip && <span className="link-line back-to">‹ {back}</span>}
            <GroupTitle {...{ title, name, hasStrip, isUnsaved, own }} />
          </Group>
          {hasStrip && <GroupNav session={session} groupId={group.id} />}
          <Group gap="xs" wrap="nowrap" onKeyDown={toolKeys}>
            {look}
            <Group gap={4} wrap="nowrap">
              <UndoButtons history={undo} />
              <GroupMenu
                {...{ session, group, change, edit }}
                onRemovePhoto={onRemovePhoto}
                picture={picture}
                print={print}
                isUnsaved={own !== undefined}
              />
            </Group>
          </Group>
        </Group>
      }
    />
  )
}
