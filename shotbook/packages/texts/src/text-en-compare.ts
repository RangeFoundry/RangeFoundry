/** The English texts of the compared values, apart from the others so that the first screen need not load them: `addEnglish` adds them. */
export const enCompare = {
  'compare.cannotTell': 'Too few shots to tell {others} apart from A.',
  'compare.cannotTellIn': 'Too few shots to tell {name} apart from A in: {values}.',
  'compare.differs': { one: '{name} differs from A in: {values}.', other: '{name} differ from A in: {values}.' },
  'compare.cep.less': 'tighter',
  'compare.cep.more': 'wider',
  'compare.velocityMean.less': 'slower',
  'compare.velocityMean.more': 'faster',
  'compare.velocitySd.less': 'more even',
  'compare.velocitySd.more': 'less even',
  'compare.strayShot':
    '{values}: shot {n} of {group} ({label}) lies far from the others, and without it this difference would not show. Look at it first.',
  'compare.strayVelocity':
    '{values}: velocity {n} of {group} ({label}) lies far from the others, and without it this difference would not show. Look at it first.',
  'compare.enlargingShot':
    '{value}: shot {n} of {group} ({label}) lies far from the others and alone makes this value much larger. Look at it first.',
  'compare.enlargingVelocity':
    '{value}: velocity {n} of {group} ({label}) lies far from the others and alone makes this value much larger. Look at it first.',
  'compare.noneShown': 'No difference shown in {values} between {others} and A. A smaller one can still be there.',
  'compare.nothingShared':
    'No value can be tested between {name} and A: one side has only shots, the other only velocities.',
  'compare.noDistance':
    '{name}: a group has no distance, so its size is not compared. Open that group and set Distance at the top.',
  'compare.noSpread': 'Not tested between {name} and A: {values}. All readings of at least one side are equal.',
  'compare.how': 'How this is worked out',
  'compare.compared': 'Compared values',
  'compare.onlyDifferences': 'Only differences',
  'compare.baseline': '{name} (baseline)',
  'compare.meaningful': '(meaningful)',
  'compare.tooFew': 'Too few shots or velocities to tell: {values}.',
  'compare.tooFewMeans':
    'Too few means: a CEP or velocity SD twice as large would be missed in more than 2 of 10 comparisons. Without a shown difference, a velocity mean needs at least 5 velocities to tell.',
  'compare.unequal':
    'Unequal counts: {values}. These values grow with the number of shots or velocities, so the count alone can make the difference.',
  'compare.same': 'No difference shown in: {values}. A smaller one can still be there.',
  'compare.sameAbove': 'With these shots, velocity means stand out only when measured more than {difference} apart.',
  'compare.untested': 'Not tested, so no result either way: {values}.',
  'compare.radiusReadsLow':
    'In groups of 3 to 5 shots, the mean radius reads low, by 10 to 20 % on average. The CEP of several groups together is affected less.',
  'compare.whyUntested':
    'Extreme spread and mean radius are not tested: the CEP already tests the group size, and each further test would make real differences harder to find. Extreme spread also depends on only two shots.',
  'compare.shaded':
    'Shaded: the difference is larger than chance usually makes it. It can be real although the ranges below the SD of the two groups overlap. The limit holds for all tested values together: where nothing differs, at most 5 of 100 comparisons shade anything. For the CEP and the velocity SD, the app tests how far the shots lie from their centre, or the velocities from their mean, on average. A value that is larger only because of one stray shot is therefore rarely shaded.',
} as const
