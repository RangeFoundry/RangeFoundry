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

/** A heading with its paragraphs. */
export interface PrivacyPart {
  title: string
  text: readonly string[]
}

/** `**` marks bold words. It names GitHub Pages as the host: a copy of the app on another host needs other texts. */
export interface PrivacyPolicy {
  short: string
  scope: string
  /** The heading over who runs this copy of the app. */
  responsible: string
  device: PrivacyPart
  photos: PrivacyPart
  hosting: PrivacyPart
  /** The name of the link to the privacy statement of the host. */
  hostPolicy: string
  contact: PrivacyPart
  links: PrivacyPart
  rights: PrivacyPart
  /** The right to object, which the GDPR wants apart from the rest (Art. 21(4)). */
  objection: PrivacyPart
  /** With the `{date}` of the version. */
  version: string
}

export const privacyPolicies: Readonly<Record<Language, PrivacyPolicy>> = { en, de, fr, it, es, cs, pl, sv }
