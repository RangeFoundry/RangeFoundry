/** The example target of the first screen: a group that is in no file, and never goes into one. */
import { emptyShotbookFile } from '@rangefoundry/session-model'
import { addEnglish, enExample, type Translate } from '@rangefoundry/shotbook-texts'
import { exampleTarget } from './example-target.ts'
import { type Unsaved, unsavedIn } from './unsaved.ts'

addEnglish(enExample)

export async function exampleGroup(t: Translate): Promise<Unsaved> {
  const response = await fetch('./example/target.jpg')
  if (!response.ok) throw new Error(`The example target: ${response.status}`)
  const photo = new File([await response.blob()], 'example.jpg', { type: 'image/jpeg' })
  const own = unsavedIn(emptyShotbookFile(), photo, (n) => t('group.defaultName', { n }), { setup: exampleTarget })
  return { ...own, session: { ...own.session, name: t('example.name') }, isExample: true }
}
