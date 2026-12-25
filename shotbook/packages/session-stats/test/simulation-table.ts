/** Prints how often compare shows a difference, to run when you change compare: `pnpm run simulate [runs per line]`, about a minute for 1500; the lines with a real difference or a flyer take a quarter of them. */
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { type Setup, shares } from './simulation.ts'

interface Line {
  name: string
  setups: Setup[]
  pooled?: boolean
}

const counts = [
  [5, 5],
  [10, 10],
  [20, 20],
  [50, 50],
  [5, 20],
  [50, 5],
  [10, 50],
] as const
const shapes = [
  ['round', 1],
  ['2:1', 2],
] as const

/** `others` setups of `b` shots against one of `a`; the first of them is `changed`. */
const setupsOf = (
  [a, b]: readonly [number, number],
  others: number,
  all: Partial<Setup>,
  changed: Partial<Setup> = {},
): Setup[] => [
  { shots: a, ...all },
  { shots: b, ...all, ...changed },
  ...Array.from({ length: others - 1 }, () => ({ shots: b, ...all })),
]

const lines: Line[] = [1, 3].flatMap((others) =>
  counts.flatMap(([a, b]) => [
    ...shapes.flatMap(([shape, long]) =>
      [false, true].map((pooled) => ({
        name: `none ${shape} ${pooled ? 'sessions' : 'groups'} ${others + 1} setups ${a}/${b}`,
        setups: setupsOf([a, b], others, { long }),
        pooled,
      })),
    ),
    ...shapes.flatMap(([shape, long]) =>
      [1.5, 2].map((ratio) => ({
        name: `ratio ${ratio} ${shape} groups ${others + 1} setups ${a}/${b}`,
        setups: setupsOf([a, b], others, { long }, { ratio }),
      })),
    ),
    {
      name: `mean 1 SD faster round groups ${others + 1} setups ${a}/${b}`,
      setups: setupsOf([a, b], others, {}, { shift: 1 }),
    },
    {
      name: `one flyer in B round sessions ${others + 1} setups ${a}/${b}`,
      setups: setupsOf([a, b], others, {}, { flyers: 1 }),
      pooled: true,
    },
    {
      name: `one flyer in B round groups ${others + 1} setups ${a}/${b}`,
      setups: setupsOf([a, b], others, {}, { flyers: 1 }),
    },
  ]),
)

/** Few velocities against many, where Welch's test alone gives too many false alarms; without holes the mean and the SD have the whole limit. */
const lopsided: Line[] = [
  [2, 50],
  [3, 9],
  [3, 15],
  [3, 50],
  [5, 15],
  [5, 20],
  [8, 16],
  [8, 24],
].flatMap(([a = 0, b = 0]) =>
  [1, 3].map((others) => ({
    name: `none velocities only ${others + 1} setups ${a}/${b}`,
    setups: setupsOf([a, b], others, { velocitiesOnly: true }),
  })),
)
lines.push(...lopsided, {
  name: 'none velocities only 4 setups 50/3',
  setups: setupsOf([50, 3], 3, { velocitiesOnly: true }),
})

const percent = (x: number) => (100 * x).toFixed(1).padStart(6)

if (isMainThread) {
  const runs = Number(process.argv[2] ?? 1500)
  const size = Math.min(10, availableParallelism())
  const results = new Map<number, string>()
  const workers = Array.from(
    { length: size },
    (_, i) =>
      new Promise((done, failed) => {
        new Worker(new URL(import.meta.url), { workerData: { i, size, runs } })
          .on('message', ([n, text]: [number, string]) => results.set(n, text))
          .on('error', failed)
          .on('exit', done)
      }),
  )
  await Promise.all(workers)
  console.log(`${'of 100 comparisons'.padEnd(52)}   any   CEP  mean    SD  | of shown: stray shot named   the flyer`)
  for (const [n, line] of lines.entries()) console.log(line.name.padEnd(52) + results.get(n))
} else {
  const { i, size, runs } = workerData as { i: number; size: number; runs: number }
  for (const [n, line] of lines.entries())
    if (n % size === i) {
      const s = shares(line.setups, line.pooled, line.name.startsWith('none') ? runs : runs / 4, n + 1)
      const shown = [s.any, s.cep, s.velocityMean, s.velocitySd].map(percent).join('')
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a port between threads takes none
      parentPort?.postMessage([n, `${shown}  |${percent(s.stray).padStart(29)}${percent(s.flyer).padStart(12)}`])
    }
}
