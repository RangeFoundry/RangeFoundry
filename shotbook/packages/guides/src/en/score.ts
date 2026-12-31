import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook adds up your rings by the rules of your discipline. This is not an official result.',
  steps: [
    {
      text: 'Open a group with shots and tap {setup.statistics}, below the target.',
      note: 'On a wide screen, {setup.statistics} is to the right of the target.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Tap {setup.discipline}, search for yours and choose it.',
      note: 'Is yours not there? Make it yourself: {nav.library}, {library.disciplines}.',
      see: 'the distance and the target face of this discipline.',
    },
    {
      text: 'Is that what you shot? Tap {setup.useBoth}.',
      note: 'If not, choose {setup.face} and {setup.distance} yourself. Choose your {setup.cartridge} too. If you like, add your {setup.weapon}: Shotbook keeps it under {nav.library}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Scroll down, tap {group.statistics} and read {stat.score}.',
      note: 'On a phone, tap {done} first.',
      see: 'the total, and how it was scored. The list under {shots.title} has the rings of each shot.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'How a hole counts',
    pictures: [
      { name: 'touch', caption: '**Touch,** most events: the best ring the hole touches. Here 10.' },
      { name: 'centre', caption: '**Centre:** the ring with the middle of the hole. Here 9.' },
      { name: 'outward', caption: '**Outward:** the best ring around the whole hole. Here 8.' },
    ],
    points: [
      '**Which rules?** Those of your discipline on this face. Without a discipline, those of the event nearest to your distance, and without a distance the usual ones of the face.',
      '**How large is the hole?** As large as the scoring gauge of the event if you chose a discipline, else as the bullet diameter of your cartridge. If one is unknown, Shotbook takes the other. If both are, it takes the size the photo clearly shows, or else the smallest usual one, and says so where another size would give other rings.',
      '**Several bulls?** Each one has its own centre and rings. Shots on a sighting bull and excluded shots count neither for the score nor for the group.',
      '**A shot missed the target?** Tap **+** at {shots.missed}, below the shots in the list {shots.title}. It is then one of your shots and scores 0.',
      '**Whole rings or tenths?** The score counts the way your discipline does, mostly in whole rings. If the target face allows tenths too, their sum stands beside the score in small type. If your discipline counts tenths, you see only that sum. An inner ten adds no points.',
      '**The score of a whole session?** Set the {setup.discipline} once, at the head of the session: it holds for all its targets. There you see the total out of the most there can be, each stage, and how many shots are missing or too many. While targets still wait to be confirmed, you see the sum so far and how many targets it is from. For a combined match (Kombi) you also see the precision part as a score of its own.',
      '**Many sessions without a discipline?** From two on, {nav.stats} says so at the top. Tap {later.add} there: one answer holds for all sessions on the same target at the same distance. Sessions that do not go with it stay as they are, and nothing you have entered is replaced. Once closed, the line comes back after five more such sessions.',
    ],
  },
  trouble: [
    '**Shotbook asks whether to measure the shots again.** You chose another target face than before. If the shots were measured on a photo by the rings of the old one, their score is now wrong: tap {photo.again.action}. If the photo is not on this device, take a new one.',
    '**Your target is not in the list.** Tap {setup.face}, then {face.add}. Enter the diameter of the 10, the step and the black. Shotbook keeps it on this device and puts it in the files you save.',
    '**There is no score.** Choose a target face or confirm the suggested one. Some faces also need the {setup.distance} or the {setup.discipline}, set or confirmed. Velocities alone have no score.',
    '**The score rests on an assumption.** Shotbook does not know how large your holes are, or which rules you shot by. Choose your air gun pellet, or a cartridge with a bullet diameter.',
  ],
}
