/**
 * The wind and the light of a session: a choice, for the wind where it comes from, and a note. The file holds them as
 * one English text ("strong from NE; gusts at the berm"), which every app version opens and shows. Text of any other form is a note.
 */
export const conditionChoices = {
  wind: ['calm', 'light', 'moderate', 'strong', 'gusty'],
  light: ['sunny', 'overcast', 'mixed', 'indoor', 'artificial'],
} as const

export type ConditionKind = keyof typeof conditionChoices

export const windPoints = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const

export interface Condition {
  /** One of the {@link conditionChoices}. */
  choice?: string | undefined
  /** One of the {@link windPoints}. */
  from?: string | undefined
  note: string
}

const forms: Readonly<Record<ConditionKind, RegExp>> = {
  wind: new RegExp(`^(${conditionChoices.wind.join('|')})?(?:(?:^| )from (${windPoints.join('|')}))?(?:; (.+))?$`, 's'),
  light: new RegExp(`^(${conditionChoices.light.join('|')})()(?:; (.+))?$`, 's'),
}

export function readCondition(kind: ConditionKind, text = ''): Condition {
  const [, choice, from, note = ''] = forms[kind].exec(text) ?? []
  return choice || from ? { choice, from: from || undefined, note } : { note: text }
}

/** The text {@link readCondition} reads; empty when nothing is chosen or noted. */
export function writeCondition({ choice, from, note }: Condition): string {
  const chosen = [choice, from && `from ${from}`].filter(Boolean).join(' ')
  return [chosen, note].filter(Boolean).join('; ')
}
