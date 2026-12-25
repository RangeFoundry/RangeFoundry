// @vitest-environment node
import { addEnglish, isLanguage, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import { enSharing } from '@rangefoundry/shotbook-texts/sharing-texts'
import { expect, it } from 'vitest'
import { consentKeys, consentVersion } from '../src/share/consent.ts'

addEnglish(enSharing)

it('keeps the consent texts of this version: a changed text needs a new version, not a new file for the old one', async () => {
  const languages = Object.keys(languageNames).filter(isLanguage)
  const texts = await Promise.all(
    languages.map(async (language) => {
      const t = await loadTranslate(language)
      return [language, Object.fromEntries(consentKeys.map((key) => [key, t.message({ key })]))]
    }),
  )
  await expect(`${JSON.stringify(Object.fromEntries(texts), undefined, 2)}\n`).toMatchFileSnapshot(
    `../consent/${consentVersion}.json`,
  )
})
