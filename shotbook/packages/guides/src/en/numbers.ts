import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'You know which number to look at, and how far you can trust it.',
  steps: [
    {
      text: 'Open a group with shots, scroll down and tap {group.statistics}.',
    },
    {
      text: '**To tell others your group size,** read {stat.extremeSpread}: the distance between the two shots farthest apart. All other shots do not matter for it.',
      pictures: [{ name: 'spread', caption: 'Two shots count.' }],
    },
    {
      text: '**To judge a setup,** read {stat.meanRadius}: how far your shots are from the centre of the group, on average.',
      pictures: [{ name: 'radius', caption: 'Every shot counts.' }],
    },
    {
      text: '{stat.cep} is similar: about half of the shots land within this distance of the centre. The app uses it to compare groups.',
    },
    {
      text: '**To see a value on the target,** tap it under {group.statistics}. On a phone, tap {overlay.title} first.',
    },
    {
      text: '**For velocities,** read {stat.velocitySd}: how much they differ from their mean. Smaller means more even. {stat.velocityEs} is the fastest minus the slowest.',
    },
  ],
  more: {
    title: 'How far to trust them',
    points: [
      '**The number of shots matters.** With the same rifle, groups of 10 come out about a quarter larger than groups of 5. Always say how many shots it was.',
      '**Few shots, rough numbers.** An SD of 10 from 5 shots can stand for anything from 6 to 29. From 20 shots, it is 8 to 15. The app shows this range below the SD.',
    ],
  },
  trouble: [
    '**No angles:** set the {setup.distance} at the top of the group, or confirm the suggested one.',
    '**A shot that should not count:** tick {shots.flyer} beside it. Do this only if you know what went wrong.',
  ],
}
