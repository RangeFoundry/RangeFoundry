import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook adds up your rings by the rules of your discipline. This is not an official result.',
  steps: [
    {
      text: 'Open a group with shots. At the top, tap the box with {setup.cartridge}, {setup.face} and {setup.distance}.',
    },
    {
      text: 'Tap {setup.discipline}, search for yours and choose it.',
      see: 'the distance and the target face of this discipline.',
    },
    {
      text: 'If that is what you shot, tap {setup.useBoth}. If not, choose {setup.face} and {setup.distance} yourself. Choose your {setup.cartridge} too.',
    },
    {
      text: 'On a phone, tap {done}. Scroll down, tap {group.statistics} and read {stat.score}.',
      see: 'the total, and how it was scored. The list under {shots.title} has the rings of each shot.',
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
      '**The rules** are those of your discipline on this face. Without one, they are those of the event nearest to your distance.',
      '**The hole size** is the scoring gauge of the event if you chose a discipline, else the bullet diameter of your cartridge. If one is unknown, the app takes the other.',
      '**Several bulls:** each one has its own centre and rings. Shots on a sighting bull and excluded shots count neither for the score nor for the group.',
      '**Whole rings or tenths:** the score counts the way your discipline does, mostly in whole rings. If whole rings count and the target face allows tenths, the sum in tenths stands beside the score in small type. If your discipline counts tenths, only that sum is shown. An inner ten adds no points.',
    ],
  },
  trouble: [
    '**Your target is not in the list:** tap {setup.face}, then {face.add}. Enter the diameter of the 10, the step and the black. The app keeps it on this device and puts it in the files you save.',
    '**No score:** choose a target face or confirm the suggested one. Some faces also need the {setup.distance} or the {setup.discipline}, set or confirmed. Velocities alone have no score.',
    '**The hole size is unknown:** choose your air gun pellet, or a cartridge with a bullet diameter.',
  ],
}
