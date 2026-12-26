import { Button } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'

/** Leads to where the scale of the open photo is accepted or set, while it is a guess or missing. */
export function CheckScale({ className }: { className?: string }): ReactElement {
  const t = useText()
  return (
    <Button
      className={className}
      variant="default"
      onClick={() => {
        const row = document.querySelector<HTMLElement>('.scale-and-holes')
        row?.scrollIntoView()
        row?.focus({ preventScroll: true })
      }}
    >
      {t('photo.checkScale')}
    </Button>
  )
}
