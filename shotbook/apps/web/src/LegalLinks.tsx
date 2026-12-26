import { Group } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { MouseEvent, ReactElement } from 'react'
import { owner } from './owner.ts'
import { AnchorLink } from './ui.tsx'

/** A new tab while a photo is open: its marks are in no file yet, and leaving would discard them. */
const keepPhoto = ({ currentTarget }: MouseEvent) => {
  const target = document.querySelector('.photo-check, .photo-start') ? '_blank' : ''
  for (const link of currentTarget.querySelectorAll('a')) link.target = target
}

/** The links to the imprint and the privacy policy, in other languages with the German word beside each, which visitors from Germany look for; none in a build that names nobody. */
export function LegalLinks({ className = '' }: { className?: string }): ReactElement | null {
  const t = useText()
  if (owner === undefined) return null
  const german = (word: string) =>
    t.language !== 'de' && (
      <span>
        {'\u00a0/ '}
        <span lang="de">{word}</span>
      </span>
    )
  return (
    <Group className={`link-line ${className}`} gap="0 var(--mantine-spacing-md)" onClickCapture={keepPhoto}>
      <AnchorLink to="/imprint">
        {t('imprint.title')}
        {german('Impressum')}
      </AnchorLink>
      <AnchorLink to="/privacy">
        {t('privacy.title')}
        {german('Datenschutz')}
      </AnchorLink>
    </Group>
  )
}
