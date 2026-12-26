import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'You learn whether one setup is better, or whether it could be luck.',
  steps: [
    {
      text: 'Shoot a group with each setup, at the same distance and with the same number of shots. Take at least 15 each, better 20, and 35 if you also measure velocities.',
    },
    {
      text: 'Under {session.notes} in the session or any of its groups, type what you changed or tap a suggestion, such as {note.newScope}. Later you still know what made the difference.',
    },
    {
      text: 'Set the {setup.distance} at the top of both groups. Without it, the app cannot compare their sizes.',
    },
    {
      text: 'Open {nav.compare}, tap {compare.add} and tick both groups. The first one becomes A. On a phone, tap {nav.compare} below the list. The app also offers pairs: a tap on one compares it right away.',
      see: 'a sentence with the answer, and a table below it.',
    },
    {
      text: 'Read the sentence. It names the values that differ, or says that no difference shows or that there are too few shots to tell. If a line below names a single far-off shot, look at that shot first. In the picture, it has a ring.',
    },
    {
      text: 'Look for shaded values in the table. **Shaded means that the difference is larger than luck usually makes it.** The app tests {stat.cep}, {stat.velocityMean} and {stat.velocitySd}. The others are never shaded.',
    },
  ],
  more: {
    title: 'How many shots does it take?',
    points: [
      '**Luck is big.** Fire 5 shots twice with the same rifle. In about half of all tries, one group is at least 1.3 times as large as the other.',
      '**One setup spreads twice as much:** with 5 shots each, the app shows it in about 3 of 10 tries, with 10 in 7, with 20 nearly always.',
      '**One and a half times as much:** with 5 shots each in about 1 of 10 tries, with 10 in 3, with 20 in more than half. With velocities too, it takes some more.',
    ],
  },
  trouble: [
    '**Too few shots to tell:** shoot more with both. Several groups count together if each setup has its own session: choose {nav.sessions} above the list.',
    '**A size is not compared:** the distance of a group is missing, or only suggested. Set or confirm it at the top of that group. Above the table, the app says which one.',
    '**Nothing is shaded:** a small difference can still be there. More shots can show it.',
  ],
}
