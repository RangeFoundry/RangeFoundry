/** What the user relies on when they share a photo: the texts of the offer, the sheet, the privacy note and the delete. `consent/<version>.json` keeps every version in every language, to tell what somebody read. */

/** Raise it with any change to a text below, in any language, once photos can be shared: the test then writes the new file. Never change an older file. */
export const consentVersion = 1

export const consentKeys = [
  'share.offer',
  'share.offer.next',
  'share.only',
  'share.title',
  'share.preview',
  'share.responsible',
  'share.what',
  'share.use',
  'share.terms',
  'share.check',
  'share.canDelete',
  'share.ownPhoto',
  'share.noNames',
  'share.allMarked',
  'share.name',
  'share.name.hint',
  'share.publicOk',
  'share.publicOk.name',
  'share.send',
  'share.dontSend',
  'share.keepId',
  'share.change',
  'share.privacy',
  'share.privacy.kept',
  'share.delete.title',
  'share.delete.text',
] as const

export type ConsentKey = (typeof consentKeys)[number]
