/** The way to the page where a link that somebody shared is pasted, on a phone in a menu; not in the route of the Library, whose texts the first screen would load. */
import { useText } from '@rangefoundry/range-ui'
import { addEnglish, enLink } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { ActionMenu } from './ActionMenu.tsx'
import { ButtonLink } from './ui.tsx'

addEnglish(enLink)

export function FromLink(): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const library = t('nav.library')
  return (
    <>
      <ButtonLink className="words-wrap" variant="default" to="/library/link" visibleFrom="sm">
        {t('link.paste')}
      </ButtonLink>
      <ActionMenu
        label={t('session.actions', { session: library })}
        title={library}
        actions={[{ label: t('link.paste'), run: () => void navigate({ to: '/library/link' }) }]}
        hiddenFrom="sm"
      />
    </>
  )
}
