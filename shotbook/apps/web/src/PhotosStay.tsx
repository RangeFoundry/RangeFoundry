import { Anchor } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { Link } from '@tanstack/react-router'
import { type ReactElement, useEffect, useState } from 'react'
import { photosUsed } from './photos.ts'

/** In the question of Start fresh: how many photos of groups stay when the sessions go, and the way to delete them. */
export function PhotosStay({ onLeave }: { onLeave: () => void }): ReactElement {
  const t = useText()
  const [n, setN] = useState(0)
  useEffect(() => {
    photosUsed().then(
      ({ count }) => setN(count),
      (e: unknown) => console.error(e),
    )
  }, [])
  if (n === 0) return <></>
  return (
    <>
      {' '}
      {t('stored.photosStay', { n })}{' '}
      <Anchor component={Link} to="/settings" onClick={onLeave}>
        {t('nav.settings')}
      </Anchor>
    </>
  )
}
