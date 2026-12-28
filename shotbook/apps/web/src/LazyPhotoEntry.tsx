/** The photo screen, and the holes of a saved target to change with its gestures, whose code is loaded when one first opens. */
import { Loader } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ComponentType, lazy, type ReactElement, Suspense } from 'react'
import type { EditHolesProps } from './photo/EditHoles.tsx'
import type { PhotoEntryProps } from './photo/PhotoEntry.tsx'
import { NotLoaded } from './ui.tsx'

/** Shown in place of the photo screen when its code does not load, as with no connection and nothing kept offline. */
function PhotoNotLoaded(): ReactElement {
  const t = useText()
  return <NotLoaded>{t('entry.photoNotLoaded')}</NotLoaded>
}

const loaded = <P extends object>(load: () => Promise<ComponentType<P>>) =>
  lazy(async () => {
    try {
      return { default: await load() }
    } catch (e) {
      console.error(e)
      return { default: PhotoNotLoaded }
    }
  })

const LoadedEntry = loaded(async () => (await import('./photo/PhotoEntry.tsx')).PhotoEntry)
const LoadedHoles = loaded(async () => (await import('./photo/EditHoles.tsx')).EditHoles)

function Late({ children }: { children: ReactElement }): ReactElement {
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
      {children}
    </Suspense>
  )
}

export const PhotoEntry = (props: PhotoEntryProps): ReactElement => (
  <Late>
    <LoadedEntry {...props} />
  </Late>
)

export const EditHoles = (props: EditHolesProps): ReactElement => (
  <Late>
    <LoadedHoles {...props} />
  </Late>
)
