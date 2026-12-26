/** The photo screen, whose code is loaded when it first opens. */
import { Loader } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { lazy, type ReactElement, Suspense } from 'react'
import type { PhotoEntryProps } from './photo/PhotoEntry.tsx'
import { NotLoaded } from './ui.tsx'

/** Shown in place of the photo screen when its code does not load, as with no connection and nothing kept offline. */
function PhotoNotLoaded(): ReactElement {
  const t = useText()
  return <NotLoaded>{t('entry.photoNotLoaded')}</NotLoaded>
}

const Loaded = lazy(async () => {
  try {
    return { default: (await import('./photo/PhotoEntry.tsx')).PhotoEntry }
  } catch (e) {
    console.error(e)
    return { default: PhotoNotLoaded }
  }
})

export function PhotoEntry(props: PhotoEntryProps): ReactElement {
  const t = useText()
  return (
    <Suspense
      fallback={
        // LegalLinks.tsx looks for the class: the photo is chosen already
        <div className="photo-start">
          <Loader aria-label={t('loading')} />
        </div>
      }
    >
      <Loaded {...props} />
    </Suspense>
  )
}
