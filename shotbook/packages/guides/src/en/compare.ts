import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'You learn whether one setup is better, or whether it could be luck.',
  steps: [
    {
      text: 'Shoot a group with each setup.',
      note: 'Shoot both on the same day and take turns: five with A, five with B, and again; if that gives several groups, each setup gets its own session. Keep the distance and the number of shots the same. Take at least 15 shots each, better 20, and 35 if you also measure velocities. With fewer, luck can hide the difference.',
    },
    {
      text: 'Write what you changed under {session.notes}.',
      note: 'Type it or tap a suggestion, such as {note.newScope}. Later, you still know what made the difference. You find the note in the session and in each of its groups.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Set the {setup.distance} in both groups.',
      note: 'Without it, Shotbook cannot compare their sizes.',
    },
    {
      text: 'Open {nav.stats}, tap {compare.this}, then {compare.add} and tick both groups.',
      note: 'The older one becomes A. Then tap {compare.this} below the list. Shotbook also offers pairs: one tap compares them right away.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Read the sentence with the answer.',
      note: 'It names the values that differ. Or it says that no difference shows, or that there are too few shots to tell. If a line below names a single far-off shot, look at that shot first. In the picture, it has a ring.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Look for shaded values in the table.',
      note: '**Shaded means: the difference is larger than luck usually makes it.** Shotbook tests {stat.cep}, {stat.velocityMean} and {stat.velocitySd}. The others are never shaded.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: 'How many shots does it take?',
    pictures: [{ name: 'tries', caption: 'In how many of 10 tries Shotbook shows that one setup spreads more.' }],
    points: [
      '**Luck is big.** Fire 5 shots twice with the same rifle. In about half of all tries, one group is at least 1.3 times as large as the other.',
      '**One setup spreads twice as much?** With 5 shots each, Shotbook shows it in about 3 of 10 tries, with 10 in 7, with 20 nearly always.',
      '**One and a half times as much?** With 5 shots each in about 1 of 10 tries, with 10 in 3, with 20 in more than half. With velocities too, it takes some more.',
    ],
  },
  trouble: [
    '**There are too few shots to tell.** Shoot more with both. Several groups count together if each setup has its own session: choose {nav.sessions} above the list.',
    '**A size is not compared.** The distance of a group is missing, or only suggested. Set or confirm it in that group. Above the table, Shotbook says which one it is.',
    '**Nothing is shaded.** A small difference can still be there. More shots can show it.',
  ],
}
