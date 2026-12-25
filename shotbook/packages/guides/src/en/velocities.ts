import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'The velocities from your chronograph are in your group, with their mean and SD.',
  steps: [
    {
      text: 'Open your group. If you have none yet, tap {sessions.withoutPhoto}, then {session.addGroup}. On a phone with sessions, the first one is in the ⋮ menu.',
    },
    {
      text: 'Scroll down, tap {velocities.title} and then {import.action}.',
    },
    {
      text: 'Tap {import.open} and choose the file of your chronograph. Or copy the column or the row with the velocities and paste it under {import.paste}.',
      see: 'a list of the velocities, each with a tick.',
    },
    {
      text: 'If no {import.unit} is chosen, choose the one your chronograph shows.',
    },
    {
      text: 'Compare the mean with your chronograph. Remove the tick from anything that was not your shot.',
      see: 'the same mean. The SD can be a little larger, as some devices work it out in another way.',
    },
    {
      text: 'Tap {import.add 5}, with your own number.',
      see: 'the list in your group, and the values under {group.statistics}.',
    },
  ],
  trouble: [
    '**A spreadsheet or a FIT file** cannot be read. Save it as CSV, or copy the column.',
    '**The app asks what a comma means:** choose the answer that fits the display of your chronograph.',
    '**No file at all:** type the velocities into the field under {velocities.title}, with a space between them.',
  ],
}
