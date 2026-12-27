import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'You know which number to look at, and how far you can trust it.',
  steps: [
    {
      text: 'Open a group with shots, scroll down and tap {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'To tell others your group size, read {stat.extremeSpread}.',
      note: 'It is the distance between the two shots farthest apart. The other shots do not matter for it.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'To judge a setup, read {stat.meanRadius}.',
      note: 'It says how far your shots are from the centre of the group, on average. So every shot counts.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'To compare groups, read {stat.cep}.',
      note: 'It is similar: about half of your shots land within this distance of the centre. Shotbook compares groups by it too.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'To see a value on the target, tap it under {group.statistics}.',
      note: 'On a phone, tap {overlay.title} first.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'For velocities, read {stat.velocitySd}.',
      note: 'It says how much they differ from their mean: the smaller, the more even. {stat.velocityEs} is the fastest minus the slowest.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'How far to trust them',
    pictures: [{ name: 'ranges', caption: 'What an SD of 10 can stand for.' }],
    points: [
      '**Few shots give rough numbers.** An SD of 10 from 5 shots can stand for anything from 6 to 29. From 20 shots, it is 8 to 15. Shotbook shows this range below the SD.',
      '**Always say how many shots it was.** With the same rifle, groups of 10 come out about a quarter larger than groups of 5.',
      '**Which way do the hits have to go?** From 5 shots on, this stands below {stat.offset} if {setup.distance} and point of aim are set, and it is right only if the photo is upright. {sight.chance} means: shoot more before you adjust the sight.',
    ],
  },
  trouble: [
    '**You see no angles.** Set the {setup.distance} at the top of the group, or confirm the suggested one.',
    '**One shot should not count.** Tick {shots.flyer} beside it. Do this only if you know what went wrong.',
  ],
}
