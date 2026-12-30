/** The English texts of what the targets and the last session say of a session, apart from the others so that the first screen need not load them: `addEnglish` adds them. */
export const enTargets = {
  'setup.goWithAll': 'Go with all targets: {n}',
  'setup.goWithBut': 'Go with all targets but {names}: {n}',
  'setup.notWith': 'Not with: {names}',
  'setup.from.targets': 'Goes with all targets, not set yet',
  'setup.from.targetsBut': 'Goes with all targets but {names}, not set yet',
  'discipline.exact': 'More exactly',
  'discipline.other': 'Other',
  'discipline.classes': { one: '{name} · {n} class', other: '{name} · {n} classes' },
  'session.asOn': 'As on {date}?',
  'session.useThese': 'Use these',
  no: 'No',
} as const
