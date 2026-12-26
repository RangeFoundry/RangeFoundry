import { describe, expect, it } from 'vitest'
import {
  type GapUse,
  isLikelyVelocity,
  maxStringVelocities,
  maxVelocityFileBytes,
  maxVelocityLines,
  openVelocityFile,
  readColumn,
  readVelocityText,
  type VelocityString,
  VelocityTextError,
} from '../src/index.ts'

// Every sample is made up; only the layout follows the exports it stands for.

/** A column's heading, or its number, as the app shows it. */
const nameOf = (c: { name?: string | undefined; index: number }) => c.name ?? `Column ${c.index + 1}`

/** The suggested column of a string, as read. */
function read(string: VelocityString | undefined) {
  const column = string?.columns.find((c) => c.index === string.suggested)
  if (!string || !column) throw new Error('no column was suggested')
  const reading = readColumn(string.rows, column.index, column.unit)
  return {
    name: nameOf(column),
    unit: column.unit,
    mark: reading.mark,
    shots: string.rows.map((r) => r.shot).join(' '),
    values: reading.values[reading.mark ?? '.'],
  }
}
const only = (text: string, use?: GapUse) => {
  const { strings } = readVelocityText(text, use)
  expect(strings).toHaveLength(1)
  return read(strings[0])
}

const phoneEnglish = `\uFEFF"Test load 41.0 gr"
#,SPEED (FPS),Δ AVG (FPS),KE (FT-LB),POWER FACTOR (KGR⋅FT/S),TIME,CLEAN BORE,COLD BORE,SHOT NOTES
1, 2701.5, 1.5, 2430.1, 405.2, 9:15:01 AM, , , ""
2, 2698.0, -2.0, 2424.0, 404.7, 9:15:40 AM, , , ""
4, 2700.5, 0.5, 2428.4, 405.1, 9:16:31 AM, , , "flag, moved"
-,,,,,,
AVERAGE SPEED,2700.0,,,,,,,
STD DEV,1.8,,,,,,,
SPREAD,3.5,,,,,,,
PROJECTILE WEIGHT(GRAINS),150.0,,,,,,,
SESSION NOTE,"",,,,,,,
-,,,,,,
DATE, "March 03, 2026 at 09:14",,,,,
All shots included in calculations,,,,,,,`

const phoneGerman = `Testladung, 2,1 g Pulver
\uFEFF#,Tempo (MPS),Δ DURCHSCHNITT (MPS),KE (J),Leistungsfaktor (N⋅s),Zeit,Ölschuss,Erstschuss,Schussnotizen
1,"751,3","1,2","2822,3","7,5",10:09:22,,,
2,"748,9","-1,2","2804,3","7,5",10:09:27,,,
-,,,,,,
AVERAGE SPEED,"750,1",,,,,
STANDARDABWEICHUNG,"1,7",,,,,
STREUUNG,"2,4",,,,,
Gewicht des Projektils (GRAN),"155.0",,,,,
-,,,,,,
Datum,"MÄRZ 03, 2026 10:08",,,,,`

const radar = `sep=;
Device ID;XX-0000000;;
Series No;0007;;
Total number of shots;0003;;
Units velocity;m/s;;
Units distances;m;;
Units kinetic energy;j;;
Stats - Average;801.33;m/s;
Stats - Highest;805.00;m/s;
Shot ID;V0;V10;V50;Ke0;Ke10;Proj. Weight;Date;Time
0001;805;796;761;3240;3168;10.0;03-03-2026;10:01:02
0002;798;789;754;3184;3112;10.0;03-03-2026;10:01:44
0003;801;792;757;3208;3136;10.0;03-03-2026;10:02:20`

const card = `Series,3,Shots:,3
Min,2790,Max,2811
Avg,2800,S-D,10.6
ES,21,,

1,0,2811,ft/s
2,0,2790,ft/s
3,0,2799,ft/s
----,----,----,----
Series,4,Shots:,2
Min,2850,Max,2861
1,0,2850,ft/s
2,0,2861,ft/s
----,----,----,----`

const cardPhone = `Synced on:,2026-03-03 10:00:00
Series,2026-03-03,Shots:,2
Notes,Load B
1,845,m/s
2,851,m/s
----
Synced on:,2026-03-03 10:00:00
Series,2026-03-03,Shots:,2
Notes,Load C
1,861,m/s
2,866,m/s
----`

const desktop = `Shot List,,,,,,,,
Name,Index,Velocity,Ft/lbs,PF,High,Low,Avg,Date
Load A,1,2795,2602,419,2795,2795,2795,3/3/2026 10:00:01
Load A,2,2803,2617,420,2803,2795,2799,3/3/2026 10:00:41
Load B,1,2851,2707,427,2851,2851,2851,3/3/2026 10:20:01
Load B,2,2843,2692,426,2851,2843,2847,3/3/2026 10:20:41
Load B,3,2849,2703,427,2851,2843,2848,3/3/2026 10:21:20`

describe('readVelocityText of chronograph exports', () => {
  it('reads a phone app export in English, without its summary lines', () => {
    expect(only(phoneEnglish)).toEqual({
      name: 'SPEED (FPS)',
      unit: 'ft/s',
      mark: '.',
      shots: '1 2 4',
      values: [2701.5, 2698, 2700.5],
    })
    const { strings, leftOut } = readVelocityText(phoneEnglish)
    expect(strings[0]?.name).toBe('Test load 41.0 gr')
    expect(leftOut).toContain('AVERAGE SPEED,2700.0,,,,,,,')
    // every line is either a reading or left out
    expect(leftOut).toHaveLength(phoneEnglish.split('\n').length - 3)
  })

  it('reads a phone app export in German: decimal commas in quotes, a mark inside the text', () => {
    expect(only(phoneGerman)).toEqual({
      name: 'Tempo (MPS)',
      unit: 'm/s',
      mark: ',',
      shots: '1 2',
      values: [751.3, 748.9],
    })
  })

  it('reads a radar report: semicolons, padded shot numbers, the unit in a line above', () => {
    expect(only(radar)).toEqual({ name: 'V0', unit: 'm/s', mark: '.', shots: '1 2 3', values: [805, 798, 801] })
    // the same with a NUL after each letter, as such files can have
    expect(only(radar.replaceAll(/(?<=.)/gs, '\0')).values).toEqual([805, 798, 801])
  })

  it('reads a memory card file with several strings, the unit beside each velocity', () => {
    const { strings } = readVelocityText(card)
    expect(strings.map((s) => s.name)).toEqual(['Series 3 Shots: 3', 'Series 4 Shots: 2'])
    expect(strings.map(read)).toMatchObject([
      { unit: 'ft/s', values: [2811, 2790, 2799] },
      { unit: 'ft/s', values: [2850, 2861] },
    ])
  })

  it('reads the phone export of such a card', () => {
    expect(readVelocityText(cardPhone).strings.map(read)).toMatchObject([
      { unit: 'm/s', values: [845, 851] },
      { unit: 'm/s', values: [861, 866] },
    ])
  })

  it('reads a desktop export: the shot number second, a new string where it starts again, no unit', () => {
    const { strings } = readVelocityText(desktop)
    expect(strings.map((s) => s.name)).toEqual(['Load A', 'Load B'])
    expect(strings.map(read)).toMatchObject([
      { name: 'Velocity', unit: undefined, values: [2795, 2803] },
      { name: 'Velocity', unit: undefined, values: [2851, 2843, 2849] },
    ])
  })
})

describe('readVelocityText of pasted cells', () => {
  it('reads rows copied from a spreadsheet, parted by tabs', () => {
    const rows = 'SHOT #\tSPEED (MPS)\tDEV/AVG (MPS)\tKE (J)\n1\t812,4\t0,9\t3300,0\n2\t810,6\t-0,9\t3285,4\n'
    expect(only(rows)).toMatchObject({ name: 'SPEED (MPS)', unit: 'm/s', mark: ',', values: [812.4, 810.6] })
  })

  it.each([
    ['whole numbers', '812\n815\n809', [812, 815, 809], '.', undefined],
    ['decimal points', '812.4\n815.0', [812.4, 815], '.', undefined],
    ['decimal commas', '812,4\n815,0\n809,9', [812.4, 815, 809.9], ',', undefined],
    ['thousands', '2,812\n2,807\n2,795', [2812, 2807, 2795], '.', undefined],
    ['a heading with the unit', 'Velocity (fps)\r\n2812\r\n2807\r\n', [2812, 2807], '.', 'ft/s'],
    ['units after the numbers', '812 m/s\n815 m/s', [812, 815], '.', 'm/s'],
    ['a sentence', 'v0: 812 m/s, 815.5 m/s, 809 m/s', [812, 815.5, 809], '.', 'm/s'],
    ['a row', '801 812 796 808 820', [801, 812, 796, 808, 820], '.', undefined],
    ['a unit written two ways', '801 fps 812 FPS', [801, 812], '.', 'ft/s'],
    ['a row with commas', '801, 812, 796', [801, 812, 796], '.', undefined],
    ['a row with commas alone', '801,812,796', [801, 812, 796], '.', undefined],
    ['a row with tabs', '801\t812.5\t796\n', [801, 812.5, 796], '.', undefined],
    ['a row with a unit behind it', '2801; 2812; 2796 fps', [2801, 2812, 2796], '.', 'ft/s'],
    ['a row with a unit behind each', 'v0: 812 m/s 815 m/s', [812, 815], '.', 'm/s'],
    ['a row of thousands', '2,801 2,812', [2801, 2812], '.', undefined],
    ['a row of decimal commas', '801,5 812,5', [801.5, 812.5], ',', undefined],
    ['velocities that go up by one', '810\n811\n812', [810, 811, 812], '.', undefined],
    ['carriage returns alone', '812\r815\r809', [812, 815, 809], '.', undefined],
    ['spaces in the thousands', '2 812,5\n2 807,1\n2 795,9', [2812.5, 2807.1, 2795.9], ',', undefined],
    ['apostrophes in the thousands', '2’812.5\n2’807.1', [2812.5, 2807.1], '.', undefined],
    ['a hard space in the thousands', '2\u00A0812\n2\u202F807', [2812, 2807], '.', undefined],
  ] as const)('reads one column: %s', (...[, text, values, mark, unit]) => {
    expect(only(text)).toMatchObject({ values, mark, unit })
  })

  it.each(['-', '−'])('reads rows with a difference below zero written with %s', (minus) => {
    expect(only(`801.2 m/s, ${minus}1.5\n804.2 m/s, 1.5`).values).toEqual([801.2, 804.2])
  })

  it('leaves out a summary, and keeps a shot without a velocity as a row without a reading', () => {
    const { strings, leftOut } = readVelocityText('Shot,Velocity\n1,812\n2,ERR\n3,\n4,809\nAverage,810.5')
    expect(read(strings[0])).toMatchObject({ shots: '1 2 3 4', values: [812, undefined, undefined, 809] })
    expect(leftOut).toEqual(['Shot,Velocity', 'Average,810.5'])
  })
})

describe('a summary among the shots', () => {
  const heads = 'Load,Shot,Speed (ft/s),Note'

  it('is no shot, though its second cell is a whole number as a shot number is', () => {
    const rows = ['A,1,2800,ok', 'A,2,2810,ok']
    const summaries = [
      'Min,2800,Max,2810',
      'Avg,2805,S-D,5',
      'Load,7,Shots:,2',
      'Average speed,2805,ft/s,',
      'Streuung,10,,',
    ]
    const { strings, leftOut } = readVelocityText([...summaries, heads, ...rows, ...summaries].join('\n'))
    expect(strings.map((s) => read(s).values)).toEqual([[2800, 2810]])
    expect(leftOut).toEqual([...summaries, heads, ...summaries])
  })

  it('is not a shot of a load that is named like one', () => {
    const text = [heads, 'Max,1,2800,ok', 'Max,2,2810,flag 3', 'High load,1,2795,', 'High load,2,2797,'].join('\n')
    expect(readVelocityText(text).strings.map((s) => read(s).values)).toEqual([
      [2800, 2810],
      [2795, 2797],
    ])
  })
})

const lines = (...rows: string[]) => rows.join('\n')

describe('a shot with a note that is also the name of a summary', () => {
  it.each([
    ['commas', lines('Load,Shot,Impact,Speed (fps)', 'A,1,,2800', 'A,2,high,2810', 'A,3,low,2790', 'A,4,,2805')],
    ['semicolons', lines('Load;Shot;Impact;Speed (fps)', 'A;1;;2800', 'A;2;max;2810', 'A;3;min;2790', 'A;4;;2805')],
    [
      'tabs',
      lines('Load\tShot\tNote\tSpeed (fps)', 'A\t1\t\t2800', 'A\t2\tHigh\t2810', 'A\t3\tLow\t2790', 'A\t4\t\t2805'),
    ],
    [
      'decimal commas, in German',
      lines(
        'Ladung;Schuss;Notiz;Geschwindigkeit (fps)',
        'A;1;;2800,0',
        'A;2;Höchste;2810,0',
        'A;3;;2790,0',
        'A;4;;2805,0',
      ),
    ],
    [
      'a unit in its own cell',
      lines('Load,Shot,Note,Speed', 'A,1,,2800,fps', 'A,2,high,2810,fps', 'A,3,low,2790,fps', 'A,4,,2805,fps'),
    ],
    [
      'a note at each shot, and a load called "Max"',
      lines('Load,Shot,Note,Speed (fps)', 'Max,1,high,2800', 'Max,2,max,2810', 'Max,3,low,2790', 'Max,4,Max.,2805'),
    ],
  ])('keeps its place where it fits the headings: %s', (_, text) => {
    const { strings } = readVelocityText(text)
    expect(strings.map((s) => [read(s).unit, read(s).values])).toEqual([['ft/s', [2800, 2810, 2790, 2805]]])
  })

  it.each([
    ['no headings', 'A,1,,2800\nA,2,high,2810\nA,3,low,2790', 'A,2,high,2810'],
    ['no heading for the shot number', 'Note,Speed (fps)\n,2800\n,2810\nhigh,2820\n,2805', 'high,2820'],
  ])('refuses the text where the shot could be a summary, and names the line: %s', (_, text, line) => {
    expect(() => readVelocityText(text)).toThrow(`The first such line: ${line}`)
  })

  it('still leaves a summary out that has numbers below the headings of a shot', () => {
    const summaries = ['Min,330,Max,335', 'Avg,332,SD,40', 'Load,7,Shots:,50']
    const text = ['Load,Shot,Note,Speed (m/s)', 'A,1,,330', 'A,2,high,335', ...summaries].join('\n')
    const { strings, leftOut } = readVelocityText(text)
    expect(strings.map((s) => read(s).values)).toEqual([[330, 335]])
    expect(leftOut.slice(1)).toEqual(summaries)
  })
})

const offered = (text: string) =>
  readVelocityText(text).strings.flatMap((s) => s.rows.filter((r) => !r.doubtful).map((r) => r.line))
const doubtful = (text: string) =>
  readVelocityText(text).strings.flatMap((s) => s.rows.filter((r) => r.doubtful).map((r) => r.line))

const four = ['Load,Shot,Note,Speed (fps)', 'A,1,,2800', 'A,2,high,2810', 'A,3,,2790']
const three = ['Load,Shot,Speed (fps)', 'A,1,2800', 'A,2,2810', 'A,3,2790']

describe('a summary below the shots, with a number where the shot number stands', () => {
  it.each(['Shots,3,Avg,2805', 'Anzahl,3,Mittelwert,2805', 'Count,10,Max,2810', 'Shots:,3,Avg.,2805'])(
    'is left out with the count first: %s',
    (line) => {
      const { strings, leftOut } = readVelocityText([...four, line].join('\n'))
      expect(strings.flatMap((s) => s.rows.map((r) => r.line))).toEqual(four.slice(1))
      expect(leftOut).toEqual([four[0], line])
    },
  )

  it.each([
    [four, 'SD,5,Avg,2805'],
    [four, 'ES,10,Avg,2805'],
    [four, 'Series,3,Avg,2805'],
    [four, 'Series,5,Max,2810'],
    [four, 'Coups,3,Moyenne,2805'],
    [three, 'Moyenne,3,2805'],
    [three, 'Avg,4,2805'],
    // a statistic where a note stands
    [four, 'A,4,Average,2805'],
    [four, ',4,Avg,2805'],
    [four, 'A,4,S.D.,2805'],
    [['Shot,Note,Speed (fps)', '1,,2800', '2,high,2810'], '3,Mean,2805'],
    [['Shot,Note,Speed (fps)', '1,,2800', '2,max,2810'], '3,Streuung,2805'],
    // a column before the load
    [['Series,Load,Shot,Speed (fps)', '1,A,1,2800', '1,A,2,2810'], '1,Avg,3,2805'],
    [['Date,Load,Shot,Speed (fps)', '2026-03-03,A,1,2800', '2026-03-03,A,2,2810'], '2026-03-03,Moyenne,3,2805'],
    [['Rifle,Load,Shot,Speed (fps)', 'R1,A,1,2800', 'R1,A,2,2810'], 'R1,Avg,3,2805'],
  ])('is for the user to say otherwise: %#', (rows, line) => {
    const text = [...rows, line].join('\n')
    expect(doubtful(text)).toEqual([line])
    expect(offered(text)).toEqual(rows.slice(1))
    // also after a line of dashes, and once in each of two strings
    const again = [...rows, '----', line, ...rows.slice(1), line].join('\n')
    expect(doubtful(again)).toEqual([line, line])
    expect(offered(again)).toEqual([...rows.slice(1), ...rows.slice(1)])
  })

  it.each([
    ['Avg,3,2805', 'Avg,5,2810'],
    ['Moyenne,3,2805', 'Moyenne,5,2810'],
    ['Series,3,2805', 'Series,5,2810'],
  ])('is for the user too when two lines start with the same word: %s, %s', (...summaries) => {
    const text = [...three, ...summaries].join('\n')
    expect(doubtful(text)).toEqual(summaries)
    expect(offered(text)).toEqual(three.slice(1))
  })
})

describe('a name before the shot number', () => {
  it.each([
    ['one shot', ['Load,Shot,Speed (fps)', 'Max,1,2800']],
    [
      'a load named like a summary',
      ['Load,Shot,Speed (fps)', 'Avg,1,2800', 'Avg,2,2810', 'Shots,1,2795', 'Shots,2,2797'],
    ],
    ['a load named "Shots", with notes', [four[0], 'Shots,1,,2800', 'Shots,2,high,2810', 'Shots,3,low,2790']],
    ['loads in turn', ['Load,Shot,Speed (fps)', 'A,1,2800', 'B,1,2700', 'A,2,2810', 'B,2,2705']],
    ['a name for each shot', ['Id,Shot,Speed (fps)', 'S1,1,2800', 'S2,2,2810', 'S3,3,2790']],
    ['a time for each shot', ['Time,Shot,Speed (fps)', '10:31,1,2800', '10:32,2,2810', '10:32,3,2790']],
  ])('leaves the shots alone: %s', (_, table) => {
    expect(doubtful(table.join('\n'))).toEqual([])
    expect(offered(table.join('\n'))).toEqual(table.slice(1))
  })
})

const tableOf = (shot: string, speed: string) =>
  `Load,${shot},Note,${speed}\nA,1,,2800\nA,2,high,2810\nA,3,max,2790\nA,4,,2805`

describe('headings in other words', () => {
  it.each(['Vel', 'Vel (fps)', 'FPS', 'ft/s', 'Geschw.', 'MV', 'Vo', 'V [ft/s]', 'Prędkość', 'Rychlost', 'Hastighet'])(
    'reads "%s" as the speed',
    (speed) => {
      expect(only(tableOf('Shot', speed)).values).toEqual([2800, 2810, 2790, 2805])
    },
  )

  it.each(['Round', 'Rd', 'Lfd. Nr.', 'Schuss-Nr.', 'Tir', 'Tiro'])('reads "%s" as the shot number', (shot) => {
    expect(only(tableOf(shot, 'Speed (fps)')).values).toEqual([2800, 2810, 2790, 2805])
  })

  it.each(['MV (mV)', 'V [J]', 'Vel (ft-lb)'])('does not read "%s" as the speed', (other) => {
    const [string] = readVelocityText(`Shot,Muzzle,${other}\n1,2800,2100\n2,2810,2110`).strings
    expect(string?.suggested).toBeUndefined()
  })

  it('takes the shot number and not the round before it, nor an average in another language', () => {
    expect(only('Round,Shot,Speed (fps)\n1,1,2800\n1,2,2810\n1,3,2790')).toMatchObject({ shots: '1 2 3' })
    const text = 'Shot;Průměrná rychlost;Rychlost\n1;2800;2810\n2;2805;2790'
    expect(only(text)).toMatchObject({ name: 'Rychlost', values: [2810, 2790] })
  })
})

describe('a summary above the headings of the shots', () => {
  it.each([
    ['Min.,2800,ft/sec,Max.,2810,ft/sec', 'Avg.,2805,ft/sec,S.D.,50,ft/sec'],
    ['Slowest,2800,Fastest,2810', 'Median,2805,E.S.,50'],
    ['Niedrigste,2800,Höchste,2810', 'Ø,2805,Std.-Abw.,50'],
    ['Kleinste,2800,Größte,2810', 'Anzahl,50,Spannweite,50'],
    ['Min Vel,2800,Max Geschwindigkeit,2810', 'Mittelwert,2805,Std. Deviation,50'],
    ['Series,1,Schüsse,50', 'Folge,1,Anzahl,50'],
    // names the app does not know
    ['Plus lente,2800,Plus rapide,2810', 'Série,1,Coups,50'],
  ])('is no string: %s / %s', (...summary) => {
    const log = [...summary, 'Series,Shot,Speed', '1,1,2800,ft/sec', '1,2,2810,ft/sec', '----']
    const { strings, leftOut } = readVelocityText([...log, ...log].join('\n'))
    expect(strings.map((s) => read(s).values)).toEqual([
      [2800, 2810],
      [2800, 2810],
    ])
    expect(leftOut.filter((l) => summary.includes(l))).toEqual([...summary, ...summary])
  })

  it.each(['Min.,2800,Max.,2810', 'Avg.,2805,S.D.,50', 'Low,2800,E.S.,50', 'Tief,1,Höchste Geschwindigkeit,2810'])(
    'is known by its words below the shots too: %s',
    (summary) => {
      const { strings } = readVelocityText(`Series,Shot,Speed\n1,1,2800,fps\n1,2,2810,fps\n${summary}`)
      expect(strings.map((s) => read(s).values)).toEqual([[2800, 2810]])
    },
  )
})

describe('a comma that may be inside a number', () => {
  it.each([
    ['2,812 fps\n2,807 fps\n2,795 fps', [2812, 2807, 2795], '.', 'ft/s'],
    ['Velocity, fps\n2,812\n2,807\n2,795', [2812, 2807, 2795], '.', 'ft/s'],
    ['2,812.4\n2,807.1\n2,795.9', [2812.4, 2807.1, 2795.9], '.', undefined],
    ['Load A, 41 gr\n2,812\n2,807\n2,795', [2812, 2807, 2795], '.', undefined],
    ['812,4 m/s\n815,1 m/s\n809,9 m/s', [812.4, 815.1, 809.9], ',', 'm/s'],
    ['998 fps\n1,002 fps\n995 fps', [998, 1002, 995], '.', 'ft/s'],
  ] as const)('does not part %j', (text, values, mark, unit) => {
    expect(only(text)).toMatchObject({ values, mark, unit })
  })

  it.each([
    ['1,812\n2,815', [812, 815], [1812, 2815]],
    ['1,812\n2,815\n3,809', [812, 815, 809], [1812, 2815, 3809]],
    // shot 2 was missed
    ['1,812\n3,815\n4,809', [812, 815, 809], [1812, 3815, 4809]],
    ['1,812 fps\n2,815 fps', [812, 815], [1812, 2815]],
    ['1 812\n2 815', [812, 815], [1812, 2815]],
  ] as const)('asks about %j', (text, cells, number) => {
    const { strings, question } = readVelocityText(text)
    expect(strings).toEqual([])
    expect(question).toBe(text.split('\n')[0])
    expect(only(text, 'cells').values).toEqual(cells)
    expect(only(text, 'number').values).toEqual(number)
    // still there after the answer, to change it
    expect(readVelocityText(text, 'cells').question).toBe(question)
  })

  it('asks nothing where one reading is left', () => {
    // no velocity is 1.2795 or 10812
    expect(only('1,2795\n2,2803\n3,2811').values).toEqual([2795, 2803, 2811])
    expect(only('8,812\n9,815\n10,809').values).toEqual([812, 815, 809])
    // the headings of two columns
    expect(only('Shot,Velocity\n31,812\n32,815')).toMatchObject({ shots: '31 32', values: [812, 815] })
  })

  it('does not take a title with a comma as the headings of two columns', () => {
    const { strings, question } = readVelocityText('Load A, velocity (fps)\n2,812')
    expect([strings, question]).toEqual([[], '2,812'])
    expect(readVelocityText('KE (J),Velocity\n311,478 ft/s\n246,491 ft/s').question).toBe('311,478 ft/s')
    expect(readVelocityText('Load A, velocity\n2,812\n2,807').question).toBe('2,812')
    expect(offer('Load A, velocity (fps)\n1,"907,0","2816,5"').suggested).toBeUndefined()
    expect(offer('Load A, velocity\nUnits velocity,ft/s\n2812.4, 907.3\n2807.1, 903.1').suggested).toBeUndefined()
  })
})

describe('a comma that no answer explains', () => {
  it.each([
    'Shot,Velocity,Note\n1,2,812,ok\n2,2,807,ok',
    // a space after the comma, or a decimal comma after a thousands point
    '1, 2,812 fps\n2, 2,807 fps',
    'Shot, KE (J), Speed (m/s)\n1, 3,300, 812\n2, 3,310, 815',
    '#,V0 (m/s)\n1, 849,4\n2, 851,8',
    '#,Speed (fps)\n1,2.812,4\n2,2.807,9',
    // only some lines have a comma more
    'Shot,Note,Speed (m/s)\n1,ok,1,009\n2,ok,989',
    'KE (J),Note,Speed (m/s)\n3,300,ok,812\n995,ok,815',
    '1,014 m/s,ok\n995 m/s,',
    // KE or a shot number
    'KE (J),Speed (m/s),Time\n1,812,10:01\n2,815,10:02',
    // two columns, as the headings say
    'Velocity,Energy\n2 812,7\n2 807,3',
    '2026-03-03\nV0,Δ AVG\n1004,8\n988,2',
  ])('refuses %j, where it cannot tell', (text) => {
    expect(() => readVelocityText(text)).toThrow('A comma in these lines may be inside a number')
  })

  it.each([
    'Shot,Velocity,Note\n1,2,812,ok\n2,2,807,ok',
    '1,2,812\n2,2,807',
    '1,812,4\n2,815,1',
    '2,812 fps,10:01\n2,807 fps,10:02',
    '2,998 fps,10:01\n3,002 fps,10:02',
    '1,998 fps,10:01\n2,002 fps,10:02',
    '2,998 fps,10:01\n3,102 fps,10:02',
  ])('refuses %j, where it cannot tell', (text) => {
    expect(() => readVelocityText(text)).toThrow('A comma in these lines may be inside a number')
  })
})

describe('lines that may be shots', () => {
  it('refuses to leave out a shot with a note, or with fewer cells', () => {
    const problem = 'Some lines hold text beside a velocity'
    expect(() => readVelocityText('812 m/s;ok\n815 m/s;')).toThrow(problem)
    expect(() => readVelocityText('1;3300;812\n2;3310;815\n998.5;809')).toThrow(problem)
    expect(only('\t812 m/s\n\t815 m/s').values).toEqual([812, 815])
  })

  it('takes a number above velocities with a unit as a title', () => {
    expect(only('41.5\n812 m/s\n815 m/s').values).toEqual([812, 815])
    expect(readVelocityText('41.5\n812 m/s\n815 m/s').strings[0]?.name).toBe('41.5')
  })

  it('takes a line with the unit neither as headings nor as a shot', () => {
    expect(offer('Units velocity;m/s\n31;812\n32;815').suggested).toBeUndefined()
  })

  it('keeps loads named by a whole number apart in a desktop export', () => {
    const { strings } = readVelocityText(desktop.replaceAll('Load A', '41').replaceAll('Load B', '42'))
    expect(strings.map((s) => [s.name, read(s).shots])).toEqual([
      ['41', '1 2'],
      ['42', '1 2 3'],
    ])
  })

  it('reads a card export whose last string has one shot', () => {
    expect(readVelocityText(cardPhone.replace('2,866,m/s\n', '')).strings.map(read)).toMatchObject([
      { values: [845, 851] },
      { values: [861] },
    ])
  })

  it('parts strings at a line of dashes, but not in a single column', () => {
    expect(readVelocityText('1;812\n---;---\n2;815').strings).toHaveLength(2)
    expect(only('812\n---\n815').values).toEqual([812, 815])
  })
})

/** What a string offers: its columns by name, and the one it suggests. */
const offer = (text: string, k = 0) => {
  const string = readVelocityText(text).strings[k]
  return {
    names: string?.columns.map(nameOf),
    suggested: string?.columns.filter((c) => c.index === string.suggested).map(nameOf)[0],
  }
}

describe('the column', () => {
  const power = '#,SPEED (FPS),KE (FT-LB),POWER FACTOR (KGR⋅FT/S)'

  it.each([
    ['an empty cell', `${power}\n1,2701.5,2430.1,405.2\n2,,2424.0,404.7\n3,2700.0,2428,405`, [2701.5, undefined, 2700]],
    ['dashes', radar.replace('0002;798', '0002;---'), [805, undefined, 801]],
    ['zero', radar.replace('0002;798', '0002;0'), [805, 0, 801]],
    ['a space in the thousands', `${power}\n1,"2 701,5",2430,405\n2,"2 698,0",2424,404`, [2701.5, 2698]],
    ['an apostrophe', `${power}\n1,2’701.5,2430,405\n2,2’698.0,2424,404`, [2701.5, 2698]],
  ])('stays the one for speed with %s in it', (_, text, values) => {
    expect(only(text).values).toEqual(values)
    expect(offer(text).suggested).toMatch(/SPEED|V0/)
  })

  it('is not another one when the one for speed has no reading at all', () => {
    expect(offer('Shot;Speed;Avg speed\n1;ERR;812\n2;ERR;815').suggested).toBeUndefined()
  })

  it.each([
    ['Shot,Energy,Velocity\n1,2602,2795\n2,2617,2803', 'Velocity'],
    ['Schuss;Mündungsenergie;Geschwindigkeit\n1;3240;812\n2;3250;815', 'Geschwindigkeit'],
    ['Name,Index,Velocity\n41.0,1,2795\n41.0,2,2803', 'Velocity'],
    // the only one with a unit
    ['1;3300;812 m/s\n2;3310;815 m/s', 'Column 3'],
    ['1;812 m/s;796 m/s\n2;815 m/s;799 m/s', undefined],
    ['Shot;Reading;Average\n1;812 m/s;812 m/s\n2;815 m/s;813 m/s', 'Reading'],
    // nothing says which
    ['Shot;Energy;Reading\n1;2602;2795\n2;2617;2803', undefined],
    ['Shot;Energy\n1;2602\n2;2617', undefined],
    ['1;812;796\n2;815;799', undefined],
    ['Shot;Speed at 0 m;Speed at 10 m\n1;812;796\n2;815;799', undefined],
  ])('of %j is %s', (text, name) => {
    expect(offer(text).suggested).toBe(name)
  })

  it('takes small numbers that count up or down as shot numbers, not others', () => {
    expect(offer('1;812\n3;815\n20;809').names).toEqual(['Column 2'])
    expect(offer('41;2812\n42;2815').names).toEqual(['Column 1', 'Column 2'])
    // the second column after a number is none
    expect(offer('Units velocity;m/s\n28;5;786\n29;5;775\n30;1;769').suggested).toBeUndefined()
    const newestFirst = 'A,3,2795,x\nA,2,2803,x\nA,1,2851,x\nB,2,2811,x\nB,1,2799,x'
    const { strings } = readVelocityText(newestFirst)
    expect(strings.map((t) => [t.name, t.rows.map((r) => r.shot).join(' ')])).toEqual([
      ['A', '3 2 1'],
      ['B', '2 1'],
    ])
    expect(strings.map((t) => t.suggested)).toEqual([2, 2])
  })
})

/** The unit of the suggested column, or where the text contradicts itself. */
const unitOf = (text: string) => {
  const string = readVelocityText(text).strings[0]
  const c = string?.columns.find(({ index }) => index === string.suggested)
  return c?.conflict ?? c?.unit
}

describe('the unit', () => {
  it.each([
    ['Speed (fps)\n2812\n2807', 'ft/s'],
    ['Speed [m/s]\n812\n807', 'm/s'],
    ['Velocity fps\n2812\n2807', 'ft/s'],
    ['Speed (ft/sec)\n2812\n2807', 'ft/s'],
    ['812 m/sec\n815 M/SEC', 'm/s'],
    ['m/s\n812\n807', 'm/s'],
    ['Units velocity;m/s\nShot;Velocity\n1;812\n2;807', 'm/s'],
    // for the speed, not for the only other column
    ['Units velocity;m/s\nShot;Energy;\n1;2602 ft/s;\n2;2617 ft/s;', 'ft/s'],
    ['Wind,3,m/s\nShot,Velocity\n1,2812\n2,2807', undefined],
    ['Wind velocity;m/s\nShot;Velocity\n1;2812\n2;2807', undefined],
    ['Shot;Velocity (kgr ft/s)\n1;405\n2;404', undefined],
    ['Shot;Speed (m/s)\n1;2812 fps\n2;2807 fps', 'heading'],
    ['812 m/s\n2664 fps', 'cells'],
  ])('of %j is %s', (text, unit) => {
    expect(unitOf(text)).toBe(unit)
  })

  it('decides what is a likely velocity', () => {
    expect([29, 30, 2000, 2001].map((x) => isLikelyVelocity(x, 'm/s'))).toEqual([false, true, true, false])
    expect([99, 100, 6500, 6501].map((x) => isLikelyVelocity(x, 'ft/s'))).toEqual([false, true, true, false])
    expect([29, 30, 6500, 6501].map((x) => isLikelyVelocity(x))).toEqual([false, true, true, false])
  })
})

describe('quotes and names', () => {
  it('keeps a line break and commas inside a quoted cell', () => {
    const text = '#,SPEED (FPS),SHOT NOTES\n1,2701.5,"wind\n3, 900\nend"\n2,2698.0,"say ""hi"", 2,812"\n3,2700.0,""'
    expect(only(text)).toMatchObject({ shots: '1 2 3', values: [2701.5, 2698, 2700] })
  })

  it.each(['"note', '"no"te', '6" group'])('does not lose a line to a stray quote: %s', (note) => {
    const text = `Shot,Velocity,Note\n1,812,${note}\n2,815,"fine"\n3,809,`
    expect(only(text)).toMatchObject({ shots: '1 2 3', values: [812, 815, 809] })
  })

  it('takes neither the separator line nor the headings as the name', () => {
    expect(readVelocityText('sep=;\nShot;Velocity\n1;812\n2;815')).toMatchObject({
      strings: [{ name: '' }],
      leftOut: ['sep=;', 'Shot;Velocity'],
    })
    expect(readVelocityText(radar).strings[0]?.name).toBe('Device ID XX-0000000')
  })
})

const column = (n: number) => '800\n'.repeat(n)
const reading = (...cells: string[]) =>
  readColumn(
    cells.map((c, i) => ({ shot: String(i + 1), cells: [c], line: c })),
    0,
  )

describe('readColumn', () => {
  it('takes the mark that gives likely velocities for the whole column', () => {
    expect(reading('2,812', '2,807')).toMatchObject({ mark: '.', same: false, values: { ',': [2.812, 2.807] } })
    expect(reading('2.812', '2.807')).toMatchObject({ mark: ',', values: { ',': [2812, 2807] } })
    expect(reading('812,4', '', '815')).toMatchObject({ mark: ',' })
    expect(reading('812', '815')).toMatchObject({ mark: '.', same: true })
  })

  it('chooses nothing when lines disagree, or no reading is likely', () => {
    expect(reading('812,4', '812.4')).toMatchObject({ mark: undefined, same: false })
    expect(reading('2,812', '812,4').mark).toBeUndefined()
    expect(reading('12,5', '11,8').mark).toBeUndefined()
  })

  it('ignores a missed reading, and takes the unit of the text into account', () => {
    expect(reading('812,4', '---', '0', '815,0')).toMatchObject({ mark: ',' })
    const rows = [{ shot: '1', cells: ['2,812'], line: '2,812' }]
    expect(readColumn(rows, 0, 'ft/s').mark).toBe('.')
    expect(readColumn(rows, 0, 'm/s').mark).toBeUndefined()
  })
})

/** The time, ms, that the processor works on reading `text`: other programs on the machine do not add to it. */
function cpuTimeOf(text: string): number {
  const before = process.threadCpuUsage()
  expect(problemOf(text) ?? new VelocityTextError([])).toBeInstanceOf(VelocityTextError)
  const { user, system } = process.threadCpuUsage(before)
  return (user + system) / 1000
}

/** What reading `text` throws. */
function problemOf(text: string): unknown {
  try {
    readVelocityText(text)
    return undefined
  } catch (e) {
    return e
  }
}

/** The shots marked as cold bore, per string. */
const marked = (text: string) =>
  readVelocityText(text).strings.map((s) => s.rows.flatMap((r) => (r.coldBore ? [r.shot] : [])).join(' '))

describe('cold bore shots', () => {
  it.each([
    ['#,Speed (fps),Clean bore,Cold bore\n1,2790,,Yes\n2,2812,Yes,\n3,2807,,', '1'],
    ['Schuss;Geschw. (m/s);Erstschuss\n1;812,4;ja\n2;815,1;nein\n3;809,9;', '1'],
    ['Shot,Cold Bore,Speed (m/s)\n1,1,805\n2,0,812\n3,false,808\n4,-,809', '1'],
    ['Shot,Speed (m/s),Cold-bore shot\n1,805,x\n2,812,no\n3,808,x\n4,809,Non', '1 3'],
    ['Shot,Speed (m/s),Clean bore\n1,805,Yes\n2,812,', ''],
    ['Shot,Speed (m/s)\n1,805,Yes\n2,812,', ''],
  ])('marks the shots under a heading for them: %s', (text, shots) => {
    expect(marked(text)).toEqual([shots])
  })

  it('reads the marks of each string below headings that stand once', () => {
    expect(marked('Shot,Speed (m/s),Cold bore\n1,805,Yes\n2,812,\n1,820,Yes\n2,821,')).toEqual(['1', '1'])
  })
})

describe('limits and other files', () => {
  it('refuses text without velocities, too many of them and too much text', () => {
    expect(() => readVelocityText('')).toThrow('No velocities were found')
    expect(() => readVelocityText('28\n27')).toThrow('from 30 to 2000 m/s and from 100 to 6500 ft/s')
    expect(() => readVelocityText('Notes\nWind from the left, 3 m/s')).toThrow('No velocities were found')
    expect(readVelocityText(column(maxStringVelocities)).strings[0]?.rows).toHaveLength(maxStringVelocities)
    expect(() => readVelocityText(column(maxStringVelocities + 1))).toThrow('more than 500 velocities')
    expect(() => readVelocityText(' '.repeat(maxVelocityFileBytes + 1))).toThrow('more than 1 MB')
  })

  it('opens text in the encodings of older exports', async () => {
    const utf16 = new Uint8Array([0xff, 0xfe, ...Buffer.from('812\n815', 'utf16le')])
    await expect(openVelocityFile(new Blob([utf16]))).resolves.toBe('812\n815')
    const bigEndian = new Uint8Array([0xfe, 0xff, ...Buffer.from('812\n815', 'utf16le').swap16()])
    await expect(openVelocityFile(new Blob([bigEndian]))).resolves.toBe('812\n815')
    const latin = new Uint8Array(Buffer.from('Schüsse\n812', 'latin1'))
    await expect(openVelocityFile(new Blob([latin]))).resolves.toBe('Schüsse\n812')
    await expect(openVelocityFile(new Blob([phoneGerman]))).resolves.toContain('Ölschuss')
  })

  it('refuses spreadsheets, FIT files and large files with a way on', async () => {
    const fit = [14, 32, 0, 0, 0, 0, 0, 0, ...Buffer.from('.FIT')]
    for (const start of [[0x50, 0x4b, 3, 4], [0xd0, 0xcf, 0x11, 0xe0], fit])
      await expect(openVelocityFile(new Blob([new Uint8Array([...start, 0, 0, 0, 0])]))).rejects.toThrow(
        'paste it here',
      )
    await expect(openVelocityFile(new Blob([new Uint8Array(maxVelocityFileBytes + 1)]))).rejects.toThrow('1 MB')
  })

  it('refuses too many lines before it reads them', async () => {
    await expect(openVelocityFile(new Blob(['812\n'.repeat(maxVelocityLines + 1)]))).rejects.toThrow('5000 lines')
    expect(() => readVelocityText('812\n'.repeat(maxVelocityLines + 1))).toThrow('more than 5000 lines')
    expect(() => readVelocityText('812\n'.repeat(250_000))).toThrow('more than 5000 lines')
  })

  // `n` is the largest size that matters; four times the text may take about four times as long, not sixteen
  it.each([
    ['long lines', 200_000, (n: number) => `${'1,'.repeat(n)}x\n${'"'.repeat(n + 1)}`],
    ['many strings', 2500, (n: number) => '1,2812\n--\n'.repeat(n)],
    ['open quotes', 150_000, (n: number) => `1,2812,${'"a""b,'.repeat(n)}`],
    ['spaces', 500_000, (n: number) => `1,2812,${' '.repeat(n)}"`],
    // a long limit: the runner counts the time of other programs too
  ])('is quick on %s, and stays so on longer ones', { timeout: 60_000 }, (_, n, textOf) => {
    const [part, whole] = [textOf(n / 4), textOf(n)]
    let [least, most] = [Infinity, Infinity]
    // the best of a few, by turns, so that a pause or a cold start does not count
    for (let i = 0; i < 3; i++) {
      least = Math.min(least, cpuTimeOf(part))
      most = Math.min(most, cpuTimeOf(whole))
    }
    // Linux may add the time only every few ms, so that a short text counts as 0: less than 10 ms counts as 10
    expect(most / Math.max(least, 10)).toBeLessThan(8)
    // two to three times the 2.3 s of a shared runner, the slowest machine it runs on
    expect(most).toBeLessThan(6000)
  })
})
