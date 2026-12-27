/** The way to the page where a link that somebody shared is pasted; not in the route of the Library, whose texts the first screen would load. */
import { useText } from '@rangefoundry/range-ui'
import { addEnglish, enLink } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { ButtonLink } from './ui.tsx'

addEnglish(enLink)

export function FromLink(): ReactElement {
  const t = useText()
  return (
    <ButtonLink className="words-wrap" variant="default" to="/library/link">
      {t('link.paste')}
    </ButtonLink>
  )
}
