import { Drawer, type DrawerProps } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import type { ReactElement, ReactNode } from 'react'
import { useSecondTap } from './second-tap.ts'
import { useText } from './text.ts'
import { useWindow } from './windows.ts'

export interface SheetProps
  extends Pick<
    DrawerProps,
    'closeOnClickOutside' | 'closeOnEscape' | 'onExitTransitionEnd' | 'overlayProps' | 'shadow'
  > {
  title: string
  opened: boolean
  onClose: () => void
  /** Its height: as tall as its content, unless given. */
  size?: string
  /** The most it takes on a wide screen: a form's width, unless given. */
  width?: string
  /** On a phone: no higher than this, to leave what it is about in view. */
  maxHeight?: string | undefined
  children: ReactNode
}

/** The part of the screen that a phone's keyboard leaves free, where the app tells it; else the whole screen. */
const aboveKeyboard = { top: 'var(--view-top, 0px)', bottom: 'auto', height: 'var(--view-height, 100dvh)' }

/** A window no wider than a form: from the bottom on a phone, within thumb reach, and centred where the app shows its side rail. Taller content scrolls below the title. */
export function Sheet({
  title,
  opened,
  onClose,
  closeOnEscape = true,
  size = 'auto',
  width = '34rem',
  maxHeight = '92%',
  children,
  ...drawer
}: SheetProps): ReactElement {
  const t = useText()
  // Mantine's `sm`, the width of the side rail
  const wide = useMediaQuery('(min-width: 48em)', false, { getInitialValueInEffect: false })
  const { top, zIndex } = useWindow(opened, onClose)
  const onClickCapture = useSecondTap(opened, !wide)
  return (
    <Drawer
      {...drawer}
      zIndex={zIndex}
      opened={opened}
      onClose={onClose}
      closeOnEscape={closeOnEscape && top}
      onClickCapture={onClickCapture}
      position="bottom"
      {...(wide && { transitionProps: { transition: 'pop' } })}
      title={title}
      closeButtonProps={{ 'aria-label': t('close') }}
      styles={{
        inner: { justifyContent: 'center', alignItems: wide ? 'center' : 'flex-end', ...aboveKeyboard },
        content: {
          flex: `0 1 ${width}`,
          height: size,
          maxHeight: wide ? 'calc(100% - 4rem)' : maxHeight,
          borderRadius: wide ? 'var(--mantine-radius-md)' : 'var(--mantine-radius-md) var(--mantine-radius-md) 0 0',
          scrollPaddingTop: '3.5rem',
        },
        header: { paddingBlock: 4, minHeight: 0 },
        title: { fontWeight: 700 },
        // clear of the home indicator
        body: { paddingBottom: 'calc(var(--mantine-spacing-md) + env(safe-area-inset-bottom, 0px))' },
      }}
    >
      {children}
    </Drawer>
  )
}
