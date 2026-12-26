import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'The velocities from your chronograph are in your group, with their mean and SD.',
  steps: [
    {
      text: 'Open your group.',
      note: 'None yet? Tap {sessions.withoutPhoto}, then {session.addGroup}. On a phone with sessions, you find {sessions.withoutPhoto} in the ⋮ menu.',
    },
    {
      text: 'Scroll down, tap {velocities.title}, then {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Tap {import.open} and choose the file of your chronograph.',
      note: 'Or copy the column or the row with the velocities and paste it under {import.paste}.',
      see: 'a list of the velocities, each with a tick.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Check the {import.unit}.',
      note: 'If none is chosen, choose the one your chronograph shows.',
    },
    {
      text: 'Remove the tick from anything that was not your shot.',
      note: 'Then compare the mean with your chronograph, so you know that all velocities came over right.',
      see: 'the same mean. The SD can be a little larger, as some devices work it out in another way.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Tap {import.add 5}.',
      note: 'Your button shows your own number.',
      see: 'the list in your group, and the values under {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**You have a spreadsheet or a FIT file.** Shotbook cannot read these. Save it as CSV, or copy the column.',
    '**Shotbook asks what a comma means.** Choose the answer that fits the display of your chronograph.',
    '**You have no file at all.** Type the velocities into the field under {velocities.title}, with a space between them.',
  ],
}
