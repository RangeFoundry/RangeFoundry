/** The picture of a result, whose code is loaded when it is first asked for. */
import { Loader } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'
import { latePart } from './late.ts'
import type { ResultPictureProps } from './ResultPicture.tsx'
import { NotLoaded } from './ui.tsx'

const usePart = latePart(() => import('./ResultPicture.tsx'))

export function ResultPicture(props: ResultPictureProps): ReactElement {
  const t = useText()
  const part = usePart(true)
  if (part === 'failed') return <NotLoaded>{t('loading.failed')}</NotLoaded>
  return part ? <part.ResultPicture {...props} /> : <Loader aria-label={t('loading')} />
}
