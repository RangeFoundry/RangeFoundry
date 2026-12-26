/** The quiet offer to install the app in the header, and what every such offer does. */
import { ActionIcon, Button } from '@mantine/core'
import { NameTip, useText } from '@rangefoundry/range-ui'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { type InstallWay, install, markCardSeen, useInstallWay } from './install-way.ts'
import { latePart } from './late.ts'
import { Icon, NotLoaded, Question } from './ui.tsx'

const useSteps = latePart(() => import('./InstallSteps.tsx'))

/** How to install the app here, undefined where that is not possible; `start` opens the browser's dialog, or the sheet with the steps, which the caller draws as `steps`. */
export function useInstall(): { way: InstallWay | undefined; start: () => void; steps: ReactElement | null } {
  const t = useText()
  const way = useInstallWay()
  const { file } = useBook()
  const [opened, setOpened] = useState(false)
  // there before a tap: a sheet that is open when it is first drawn does not give the focus back
  const part = useSteps(way === 'share-menu')
  const onClose = () => setOpened(false)
  return {
    way,
    start: () => {
      if (way === 'dialog') {
        // the button goes: an offer works once
        focusTitle()
        void install()
      } else {
        // only the sheet, and only with sessions, says that Safari can delete them: else the card still has to
        if (part && part !== 'failed' && file.sessions.length > 0) markCardSeen()
        setOpened(true)
      }
    },
    steps:
      part === 'failed' ? (
        <Question
          opened={opened}
          onClose={onClose}
          title={t('install.action')}
          closeButtonProps={{ 'aria-label': t('close') }}
          text={<NotLoaded>{t('loading.failed')}</NotLoaded>}
        />
      ) : (
        (part && <part.InstallSteps opened={opened} onClose={onClose} />) || null
      ),
  }
}

/** The icon of the app as the Home Screen shows it. */
export const AppIcon = ({ size }: { size: number }): ReactElement => (
  <img
    src="./brand/shotbook-192.png"
    alt=""
    width={size}
    height={size}
    style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: '22%' }}
  />
)

/** A phone with an arrow into it. */
const icon = 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M12 7v8M9 12.5l3 3l3-3'

/** In the header while the app can be installed: an icon, with its word on a wide screen; none there while `crowded`. */
export function InstallButton({ crowded }: { crowded: boolean }): ReactElement | null {
  const t = useText()
  const { way, start, steps } = useInstall()
  if (!way || crowded) return null
  const name = t('install.action')
  return (
    <>
      <Button
        visibleFrom="md"
        size="sm"
        px="xs"
        variant="subtle"
        color="gray"
        fw={400}
        leftSection={<Icon d={icon} />}
        onClick={start}
      >
        {name}
      </Button>
      <NameTip label={name}>
        <ActionIcon
          className="install-icon"
          hiddenFrom="md"
          variant="subtle"
          color="gray"
          aria-label={name}
          onClick={start}
        >
          <Icon d={icon} />
        </ActionIcon>
      </NameTip>
      {steps}
    </>
  )
}
