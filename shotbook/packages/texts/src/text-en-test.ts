/** The English texts of a load ladder and an ammunition test, apart from the others so that the first screen need not load them: `addEnglish` adds them. */
export const enTest = {
  'sheet.ladder': 'Load ladder',
  'sheet.ammunition': 'Ammunition test',
  'test.title.ladder': 'Groups by load',
  'test.title.ammunition': 'Groups by ammunition',
  'test.legend': 'Lines: your point of aim. Cross: centre of the group. All at the same scale.',
  'test.load': 'Load',
  'test.mean': 'Mean',
  'test.height': 'Height',
  'test.side': 'Side',
  'test.chance.ladder': {
    one: '{n} shot per load: such differences can be chance.',
    other: '{n} shots per load: such differences can be chance.',
  },
  'test.chance.ammunition': {
    one: '{n} shot per ammunition: such differences can be chance.',
    other: '{n} shots per ammunition: such differences can be chance.',
  },
  'test.few.ladder': 'Few shots per load: such differences can be chance.',
  'test.few.ammunition': 'Few shots per ammunition: such differences can be chance.',
  'test.range': '{from} to {to}',
  'count.loads': { one: '{n} load', other: '{n} loads' },
  'count.kinds': { one: '{n} kind', other: '{n} kinds' },
  'test.withoutRings': 'Without rings',
  'test.withRings': 'With rings',
  'test.dropsRings': 'The rings are no longer shown. All shots stay.',
  'test.tinyHoles':
    'At this scale the holes are about {size} wide, far smaller than any bullet. Is the length you typed right?',
  'print.withLoad': 'Print the load too',
  'print.withoutLoad':
    'Without the load, the name and note of the session, the ammunition and the photo are left out too, as they may tell it. The groups are called “Group 1”, “Group 2” …',
} as const
