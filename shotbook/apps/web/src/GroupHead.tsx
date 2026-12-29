/** The head of the group screen: the way back, the session and the group, Undo and the menu. */
import { Group, Title, VisuallyHidden } from '@mantine/core'
import { dayText, localeOf } from '@rangefoundry/locale-format'
import { UndoButtons, useText } from '@rangefoundry/range-ui'
import { type Session, type Group as ShotGroup, shownName } from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useState } from 'react'
import type { Action } from './ActionMenu.tsx'
import { GroupMenu, type GroupMenuProps } from './GroupMenu.tsx'
import { GroupNav } from './GroupNav.tsx'
import { useGroupLayout } from './layout.ts'
import { useSettings } from './settings.tsx'
import { toolKeys } from './TargetPanel.tsx'
import { AnchorLink, PageHead } from './ui.tsx'
import type { Change, Undo } from './undo.tsx'
import { type Unsaved, useBatch } from './unsaved.ts'

/** Which of several photos this is, and when it was taken, else the name of its file: who stops knows where. */
function WhichPhoto({ own: { at = 0, taken, start } }: { own: Unsaved }): ReactElement {
  const t = useText()
  const { language } = useSettings().display
  const all = useBatch()?.photos.length ?? 0
  const time = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' } as const
  const name = start instanceof File ? start.name : ''
  return (
    <span className="which-photo">
      <span>{t('photo.batch', { n: at + 1, all })}</span>
      <span className="photo-name">
        <span>{' ·\u00a0'}</span>
        {taken ? (
          <span>{new Date(`${taken}Z`).toLocaleString(localeOf(language), time)}</span>
        ) : (
          <span className="file-name">
            <bdi>{name}</bdi>
          </span>
        )}
      </span>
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
  // no room for the name too: it is what tells the photos apart
  const which = own?.at !== undefined && (
    <>
      <VisuallyHidden component="span">
        {name} · {t('group.notSaved')}
      </VisuallyHidden>{' '}
      <WhichPhoto own={own} />
    </>
  )
  return (
    <Title
      order={1}
      size={hasStrip ? 'md' : 'h3'}
      tabIndex={-1}
      className={hasStrip ? 'group-title-line' : 'group-title'}
      miw={0}
    >
      <span>{title}</span> {hasStrip && (which || <VisuallyHidden component="span">{name}</VisuallyHidden>)}
      {!hasStrip && (
        <span>
          {which || (
            <>
              {name}
              {isUnsaved && !own?.isExample && <span> · {t('group.notSaved')}</span>}
            </>
          )}
        </span>
      )}
    </Title>
  )
}

interface HeadProps {
  session: Session
  group: ShotGroup
  edit: Change<ShotGroup>
  undo: Undo
  onRemovePhoto: (() => void) | undefined
  picture: ReactElement | undefined
  print: Action | undefined
  /** It is in no file yet. */
  own: Unsaved | undefined
  /** The marks of a photo are to save. */
  isOpen: boolean
  /** The photos chosen with its own, in place of the groups. */
  photos: ReactElement | undefined
  /** Some of them are still to check. */
  hasMore: boolean
  /** What comes next, where that fits beside the title. */
  next: ReactNode
  /** The screen has a button to the session. */
  hasWayBack: boolean
  newPhoto: GroupMenuProps['newPhoto']
}

/** What leads to the other photos chosen, or on a phone to the other groups: it stands beside the buttons, so the target loses no room to it. An open photo waits to be saved before another group is shown. */
function stripOf({ session, group, photos, own, isOpen }: HeadProps, side: boolean): ReactElement | undefined {
  if (photos) return photos
  if (side || isOpen || own || session.groups.length < 2) return undefined
  return <GroupNav session={session} groupId={group.id} />
}

/** Undo and Redo; an open photo gets their room until there is a step, and then they stay. */
function Steps({ undo, isOpen }: Pick<HeadProps, 'undo' | 'isOpen'>): ReactElement | false {
  const isNeeded = !isOpen || undo.canUndo || undo.canRedo
  const [shown, setShown] = useState({ isOpen, is: isNeeded })
  if (shown.isOpen !== isOpen || (isNeeded && !shown.is)) setShown({ isOpen, is: isNeeded })
  return shown.is && <UndoButtons history={undo} />
}

export function GroupHead(props: HeadProps): ReactElement {
  const { session, group, edit, undo, onRemovePhoto, picture, print, own, isOpen, next } = props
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
  const strip = stripOf(props, side)
  const isUnsaved = isOpen || own !== undefined
  const hasStrip = !side && strip !== undefined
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
          <Group className="group-title-row" gap="xs" wrap="nowrap" flex={flex} miw={0}>
            {low && <span className="link-line back-sign">{back}</span>}
            {hasStrip && <span className="link-line back-line back-to">{back}</span>}
            <GroupTitle {...{ title, name, hasStrip, isUnsaved, own }} />
          </Group>
          {strip}
          <Group gap="xs" wrap="nowrap" onKeyDown={toolKeys}>
            {next}
            <Group gap={4} wrap="nowrap">
              <Steps undo={undo} isOpen={isOpen} />
              {!own?.isExample && (
                <GroupMenu
                  {...{ session, group, edit }}
                  onRemovePhoto={onRemovePhoto}
                  picture={picture}
                  print={print}
                  newPhoto={props.newPhoto}
                  canMove={!isUnsaved}
                  hasWayBack={props.hasWayBack}
                  stays={own !== undefined || props.hasMore}
                />
              )}
            </Group>
          </Group>
        </Group>
      }
    />
  )
}
