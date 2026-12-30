/** The menu of a group: to go to its session where no button leads there, to compare it, to make a picture of its result, to print it, to rename it, to add one without a photo, to remove its photo, and to delete it. */
import { Button, Group, Stack, TextInput } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import { maxNameLength, type Session, type Group as ShotGroup, withSession } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type ComponentProps, type ReactElement, useRef, useState } from 'react'
import { type Action, ActionMenu } from './ActionMenu.tsx'
import { useAddGroup } from './add-group.ts'
import { useBook } from './book.tsx'
import { SavedAsTyped } from './DetailsRow.tsx'
import { focusTitle } from './focus-title.ts'
import { MoveGroup } from './LazyMoveGroup.tsx'
import { NewPhoto } from './MorePhotos.tsx'
import { takePhotos } from './photos.ts'
import { Confirm, Icon } from './ui.tsx'
import type { Change } from './undo.tsx'

function RenameSheet(props: {
  title: string
  label: string
  value: string | undefined
  onChange: (name: string) => void
  opened: boolean
  onClose: () => void
}): ReactElement {
  const { title, label, value = '', onChange, opened, onClose } = props
  const t = useText()
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
      <Stack gap="sm" pb="md">
        <TextInput
          label={label}
          value={value}
          maxLength={maxNameLength}
          onChange={(e) => onChange(e.currentTarget.value)}
        />
        <Group justify="space-between" gap="sm">
          <SavedAsTyped />
          <Button onClick={onClose}>{t('done')}</Button>
        </Group>
      </Stack>
    </Sheet>
  )
}

export interface GroupMenuProps {
  session: Session
  group: ShotGroup
  edit: Change<ShotGroup>
  /** None without a photo. */
  onRemovePhoto: (() => void) | undefined
  /** The picture of the result, in its sheet; none without a result. */
  picture: ReactElement | undefined
  /** None while a photo is open, or where nothing prints. */
  print: Action | undefined
  /** Another photo for the group; none where it has nothing yet. */
  newPhoto: Pick<ComponentProps<typeof NewPhoto>, 'says' | 'onNew'> | undefined
  /** Of an open photo: another one in its place, its scale and its holes, and the setup of the group. */
  ofPhoto: { onNew: () => void; onScale: (() => void) | undefined; onSetup: () => void } | undefined
  /** It is in the file, and no photo is open. */
  canMove: boolean
  /** The screen has a button to the session. */
  hasWayBack: boolean
  /** It is in no file yet, and there is nothing to delete; or photos chosen with it are still to check, and the way out would lose them. */
  stays: boolean
}

/** What the menu opens. */
type Asked = 'picture' | 'photo' | 'rename' | 'move' | 'delete'

const camera =
  'M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 9a4 4 0 1 0 0 8a4 4 0 0 0 0-8'

/** What the menu has for an open photo; the sheets it opens give the focus back to what had it as they opened. */
function photoActions(ofPhoto: NonNullable<GroupMenuProps['ofPhoto']>, t: Translate, focusMenu: () => void): Action[] {
  const { onNew, onScale, onSetup } = ofPhoto
  const action = (label: string, icon: string, open: () => void): Action => ({
    label,
    icon: <Icon d={icon} size={20} />,
    run: () => {
      focusMenu()
      open()
    },
  })
  return [
    action(t('group.newPhoto'), camera, onNew),
    ...(onScale ? [action(t('photo.scaleAndHoles'), 'M3 8h18v8H3zM7 8v4M11 8v3M15 8v4M19 8v3', onScale)] : []),
    action(t('setup.statistics'), 'M5 20V10M12 20V4M19 20v-7', onSetup),
  ]
}

function useActions(props: GroupMenuProps, setOpen: (asked: Asked) => void, focusMenu: () => void): Action[] {
  const { session, group, onRemovePhoto, picture, print, newPhoto, ofPhoto, canMove, hasWayBack, stays } = props
  const t = useText()
  const addGroup = useAddGroup(session)
  const navigate = useNavigate()
  return [
    ...(ofPhoto ? photoActions(ofPhoto, t, focusMenu) : []),
    ...(stays
      ? []
      : [
          ...(hasWayBack
            ? []
            : [
                {
                  label: t('session.show'),
                  icon: <Icon d="M4 6h16M4 12h16M4 18h16" size={20} />,
                  run: () => void navigate({ to: '/sessions/$sessionId', params: { sessionId: session.id } }),
                },
              ]),
          {
            label: t('compare.this'),
            icon: <Icon d="M4 4h7v16H4zM13 4h7v16h-7z" size={20} />,
            run: () => void navigate({ to: '/compare', search: { pick: [`${session.id}/${group.id}`] } }),
          },
        ]),
    ...(picture
      ? [
          {
            label: t('result.picture'),
            icon: <Icon d="M4 5h16v14H4zM4 16l5-5l4 4l3-3l4 4M15 9h.01" size={20} />,
            run: () => setOpen('picture'),
          },
        ]
      : []),
    ...(print ? [print] : []),
    {
      label: t('group.rename'),
      icon: <Icon d="M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3" size={20} />,
      run: () => setOpen('rename'),
    },
    ...(newPhoto
      ? [
          {
            label: t('group.newPhoto'),
            icon: <Icon d={camera} size={20} />,
            run: () => setOpen('photo'),
          },
        ]
      : []),
    ...(onRemovePhoto
      ? [
          {
            label: t('target.removePhoto'),
            icon: <Icon d="M4 7h3l2-3h6l2 3h3v13H4zM9 11l6 6M15 11l-6 6" size={20} />,
            run: onRemovePhoto,
          },
        ]
      : []),
    ...(stays
      ? []
      : [
          { label: t('session.addGroup'), icon: <Icon d="M12 5v14M5 12h14" size={20} />, run: addGroup },
          ...(canMove
            ? [
                {
                  label: t('group.move'),
                  icon: <Icon d="M4 5h9v14H4zM10 12h11M17 8l4 4l-4 4" size={20} />,
                  run: () => setOpen('move'),
                },
              ]
            : []),
          {
            label: t('group.delete'),
            icon: <Icon d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" size={20} />,
            run: () => setOpen('delete'),
          },
        ]),
  ]
}

export function GroupMenu(props: GroupMenuProps): ReactElement {
  const { session, group, edit, picture } = props
  const t = useText()
  const { id: sessionId } = session
  const { update } = useBook()
  const navigate = useNavigate()
  const more = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState<Asked>()
  // both were opened from the sheet of the menu, which is gone
  const close = () => {
    setOpen(undefined)
    more.current?.focus()
  }
  const name = group.name || t('group.unnamed')
  const remove = () =>
    update((f) => withSession(f, sessionId, (s) => ({ ...s, groups: s.groups.filter((g) => g.id !== group.id) })), {
      text: t('group.deleted'),
      action: t('undo.delete'),
      focus: focusTitle,
      flip: takePhotos(sessionId, [group]),
    })
  return (
    <>
      <ActionMenu
        ref={more}
        label={t('session.actions', { session: name })}
        title={name}
        actions={useActions(props, setOpen, () => more.current?.focus())}
      />
      <Sheet title={t('result.picture')} opened={open === 'picture'} onClose={close}>
        {picture}
      </Sheet>
      {props.newPhoto && (
        <NewPhoto
          says={props.newPhoto.says}
          onNew={(start) => {
            // the photo takes the focus once it is there
            more.current?.blur()
            props.newPhoto?.onNew(start)
          }}
          opened={open === 'photo'}
          onClose={close}
        />
      )}
      {open === 'move' && <MoveGroup {...{ session, group }} opened onClose={close} />}
      <RenameSheet
        title={t('group.rename')}
        label={t('group.name')}
        value={group.name}
        onChange={(value) => edit((g) => ({ ...g, name: value }), { field: 'name' })}
        opened={open === 'rename'}
        onClose={close}
      />
      <Confirm
        opened={open === 'delete'}
        title={t('group.delete.title')}
        text={t('group.delete.text')}
        action={t('delete')}
        onConfirm={() => {
          // first away from the group, so that its screen does not say it was not found; the delete was confirmed: an open photo does not ask again
          void navigate({ to: '/sessions/$sessionId', params: { sessionId }, ignoreBlocker: true })
            .then(remove)
            .then(focusTitle)
        }}
        onClose={close}
      />
    </>
  )
}
