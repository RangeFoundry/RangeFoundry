/** The English texts of Compare, apart from the others so that the first screen need not load them: `addEnglish` adds them. */
export const enCompare = {
  'compare.pick': 'Pick 2 to 4. The oldest is the baseline A.',
  'compare.pairs': 'Compare right away',
  'compare.pair.sameSetup': 'Same cartridge, target face and distance',
  'compare.pair.otherAmmunition': 'Same weapon, other ammunition',
  'compare.pair.oneSession': 'Groups of the same session',
  'compare.pair.otherDistance': 'Same cartridge at another distance',
  'compare.thisSession': 'From this session',
  'compare.otherSessions': 'From other sessions',
  'compare.remove': 'Remove {name}',
  'compare.picked': '{n} of 4 picked',
  'compare.search': 'Search place, cartridge or date',
  'compare.gone': 'A pick was not found on this device, so it is left out.',
  'compare.firstFour': 'Only the first 4 picks are compared.',
  'compare.angles': 'Different distances, so sizes are angles.',
  'compare.oneMore': 'Pick 1 more to compare.',
  'compare.oneSession': 'Only one session so far. Switch to Groups to compare its groups.',
  'compare.oneGroup': 'Only one group so far. Add another one to a session to compare them.',
  'compare.nothing': 'Nothing to compare yet. It takes two groups with shots.',
  'compare.values': 'Values',
  'compare.within':
    'Sizes and the velocity SD of a session are within its groups, each about its own centre or mean. Its extreme spread and mean radius are the mean of those of its groups.',
  'compare.days': 'Shot on different days: the day can make a difference too.',
  'compare.aboutCentre': "Shots about each group's centre",
  'compare.target': 'Shots of the compared groups',
  'compare.cannotTell': 'Too few shots to tell {others} apart from A.',
  'compare.cannotTellIn': 'Too few shots to tell {name} apart from A in: {values}.',
  'compare.is': { one: '{name} is {how} than A.', other: '{name} are {how} than A.' },
  'compare.insteadCep': '{value} {to} instead of {from}: about half of the shots lie in this circle.',
  'compare.instead': '{value} {to} instead of {from}.',
  'compare.of': 'of {max}',
  'compare.earlier': 'Compare with an earlier session',
  'compare.sameDiscipline': 'Same discipline: {name}',
  'compare.other': 'Choose another session or group',
  'compare.change': 'Change selection',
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
  'compare.distanceOpen':
    '{name}: the distance of a group is only suggested, so its size is not compared yet. Open that group and confirm the distance at the top.',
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
    'Marked with a line on the left: the difference is larger than chance usually makes it. It can be real although the ranges below the SD of the two groups overlap. The limit holds for all tested values together: where nothing differs, at most 5 of 100 comparisons mark anything. For the CEP and the velocity SD, the app tests how far the shots lie from their centre, or the velocities from their mean, on average. A value that is larger only because of one stray shot is therefore rarely marked.',
} as const
