/** The privacy policy of the app (its `#/privacy`) in each language, apart from the other texts so that only that page loads it. The German one counts. */

import { cs } from './privacy-cs.ts'
import { de } from './privacy-de.ts'
import { en } from './privacy-en.ts'
import { es } from './privacy-es.ts'
import { fr } from './privacy-fr.ts'
import { it } from './privacy-it.ts'
import { pl } from './privacy-pl.ts'
import { sv } from './privacy-sv.ts'
import type { Language } from './text.ts'

/** Raise it with any change of what the policy says. */
export const privacyDate = '2026-12-26'

/** The data protection authority for who runs this copy of the app, named the same in every language. */
export const authority =
  'Der Landesbeauftragte für den Datenschutz und die Informationsfreiheit Rheinland-Pfalz, Hintere Bleiche 34, 55116 Mainz'

/** A numbered heading with its paragraphs. The texts refer to parts by number. */
export interface PrivacyPart {
  title: string
  text: readonly string[]
}

/** `**` marks bold words. It names the host, where the email provider is, and by the authority the state who runs this copy lives in: another copy of the app needs other texts. */
export interface PrivacyPolicy {
  title: string
  scope: PrivacyPart
  /** The page adds who runs this copy of the app. */
  controller: PrivacyPart
  hosting: PrivacyPart
  /** The names of the links to the privacy statement of the host and to the standard contractual clauses. */
  hostPolicy: string
  clauses: string
  device: PrivacyPart
  photos: PrivacyPart
  contact: PrivacyPart
  links: PrivacyPart
  automated: PrivacyPart
  rights: PrivacyPart
  /** The right to object, which the GDPR wants apart from the rest (Art. 21(4)). */
  objection: PrivacyPart
  /** The page adds the `authority`. */
  complaint: PrivacyPart
  changes: PrivacyPart
  /** With the `{date}` of the version. */
  version: string
}

export const privacyPolicies: Readonly<Record<Language, PrivacyPolicy>> = { en, de, fr, it, es, cs, pl, sv }
