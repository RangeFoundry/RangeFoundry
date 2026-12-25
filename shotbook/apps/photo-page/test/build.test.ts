import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { build } from '../src/index.ts'
import { env, store } from './download.ts'

let folder: string
let out: string
let id: string

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'photo-page-'))
  folder = join(root, 'download')
  out = join(root, 'page')
  id = randomUUID()
  mkdirSync(join(folder, 'deleted'), { recursive: true })
  mkdirSync(join(folder, 'inbox'))
})

const run = async (values = env) => {
  const lines: string[] = []
  await build(folder, out, { env: values, log: (line) => lines.push(line) })
  return lines
}
const page = (name = 'index.html') => readFileSync(join(out, name), 'utf8')
const photos = () => readdirSync(join(out, 'photos'))
const review = () => readFileSync(join(folder, 'review.html'), 'utf8')
/** Approves everything on the review page, as the owner does by copying its lines. */
const approve = () =>
  writeFileSync(
    join(folder, 'approved.txt'),
    Array.from(review().matchAll(/<code>(.+?)<\/code>/g), (m) => m[1]).join('\n'),
  )

/** Builds, approves what waits and builds again. */
const publish = async () => {
  await run()
  approve()
  return run()
}

describe('what is on the page', () => {
  it('is a photo only once approved, with its marks and texts, and nothing that tells of its sender or upload', async () => {
    await store(folder, id)
    expect(await run()).toContain(`Left out ${id}: not approved yet`)
    expect([photos(), page()]).toEqual([[], expect.not.stringContaining('<figure>')])
    approve()
    await run()
    expect(photos()).toHaveLength(1)
    for (const text of ['Submitted by <bdi>Zoë</bdi>', '50m Rifle Target', '2 shots', '7.82 mm', 'December 2026'])
      expect(page()).toContain(text)
    expect(page()).toContain('<circle cx="50.5" cy="40" r="4"/>')
    expect(page()).toContain('<a href="https://shotbook.example/#/imprint" rel="noreferrer">Imprint</a>')
    const month = new Date('2026-12-15').toLocaleDateString('de', { month: 'long', year: 'numeric' })
    for (const text of ['Eingereicht von <bdi>Zoë</bdi>', '2 Schüsse', '7,82 mm', month, 'Impressum'])
      expect(page('de.html')).toContain(text)
    const all = `${page()}${page('de.html')}${readFileSync(join(out, 'photos', photos()[0] ?? ''), 'latin1')}`
    for (const secret of [id, '2026-12', '04:05', '9.8.7', '0.912', 'consent', 'rightsTo', 'SecretCam', 'Exif'])
      expect(all, secret).not.toContain(secret)
  })

  it('is no text of a stranger as HTML', async () => {
    const name = `<script>a("1")</script>&'$&{name}`
    await store(folder, id, { submittedBy: name, target: 'unknown-face' })
    await publish()
    for (const text of [page(), page('de.html'), review()]) expect(text).not.toContain('<script')
    expect(page()).toContain('<bdi>&lt;script&gt;a(&quot;1&quot;)&lt;/script&gt;&amp;&#39;$&amp;{name}</bdi>')
    expect(page()).not.toContain('unknown-face')
  })

  it('tells no name when none was given', async () => {
    await store(folder, id, { submittedBy: undefined })
    await publish()
    expect(photos()).toHaveLength(1)
    expect(page()).not.toContain('Submitted by')
  })
})

describe('what is left out', () => {
  it.each([
    ['publicOk false', { publicOk: false }, 'its sender did not allow the public page'],
    ['no publicOk', { publicOk: undefined }, 'files missing or damaged'],
    ['no right to the photo', { ownPhoto: false }, 'files missing or damaged'],
    ['a field nobody knows', { extra: 1 }, 'files missing or damaged'],
    ['another size than the photo', { image: { width: 300, height: 200 } }, 'files missing or damaged'],
  ])('is a photo with %s, also when its line is on the list', async (_, changes, why) => {
    await store(folder, id)
    await run()
    approve()
    await store(folder, id, changes)
    expect(await run()).toContain(`Left out ${id}: ${why}`)
    expect(photos()).toEqual([])
    expect(review()).not.toContain('<figure>')
  })

  it('is a photo that changed since the owner looked at it', async () => {
    await store(folder, id)
    await publish()
    await store(folder, id, { color: '#204060' })
    expect(await run()).toContain(`Left out ${id}: changed since it was approved`)
    expect(photos()).toEqual([])
    expect(review()).toContain('<figure>')
  })

  it('is a photo its sender deleted, whose file goes from the page folder too', async () => {
    const other = randomUUID()
    await store(folder, id)
    await store(folder, other, { color: '#204060', submittedBy: 'Max' })
    await publish()
    expect(photos()).toHaveLength(2)
    writeFileSync(join(folder, 'deleted', id), '')
    expect(await run()).toContain(`Left out ${id}: deleted by its sender`)
    expect(photos()).toHaveLength(1)
    expect(page()).toContain('Max')
    expect(page() + page('de.html') + review()).not.toContain('Zoë')
  })

  it('is what is no photo', async () => {
    mkdirSync(join(folder, 'inbox', id))
    mkdirSync(join(folder, 'inbox', 'x'))
    writeFileSync(join(folder, 'inbox', '.DS_Store'), '')
    expect((await run()).slice(1, 3).toSorted()).toEqual(
      [`Left out ${id}: files missing or damaged`, 'Left out x: not a photo'].toSorted(),
    )
  })
})

describe('nothing is built', () => {
  it('without the list of deletes', async () => {
    const elsewhere = folder
    folder = join(elsewhere, 'other')
    mkdirSync(join(folder, 'inbox'), { recursive: true })
    await expect(run()).rejects.toThrow('deleted is missing')
    expect(existsSync(out)).toBe(false)
  })

  it.each([
    [{ ...env, VITE_IMPRINT_NAME: ' ' }, 'VITE_IMPRINT_NAME'],
    [{ ...env, IMPRINT_URL: undefined }, 'IMPRINT_URL'],
    [{ ...env, IMPRINT_URL: 'javascript:alert(1)' }, 'IMPRINT_URL'],
  ])('without who is responsible: %o', async (values, missing) => {
    await expect(run(values)).rejects.toThrow(missing)
    expect(existsSync(out)).toBe(false)
  })

  it('into a folder with other files, or one with the download', async () => {
    mkdirSync(out)
    writeFileSync(join(out, 'private.txt'), 'x')
    await expect(run()).rejects.toThrow('private.txt')
    out = join(folder, 'inbox')
    await expect(run()).rejects.toThrow('must lie apart')
    out = join(folder, '..')
    await expect(run()).rejects.toThrow('must lie apart')
    expect(existsSync(join(out, 'photos'))).toBe(false)
  })

  it('into a folder of photos or a page that is not its own', async () => {
    const photo = join(out, 'photos', `${'a'.repeat(64)}.jpg`)
    mkdirSync(join(out, 'photos'), { recursive: true })
    writeFileSync(photo, 'x')
    await expect(run()).rejects.toThrow('is not of this page')
    writeFileSync(join(out, 'index.html'), 'another page')
    await expect(run()).rejects.toThrow('is not of this page')
    expect([readFileSync(photo, 'utf8'), page()]).toEqual(['x', 'another page'])
  })

  it.each(['photos', 'index.html', 'photos/b.jpg'])('through a link at %s', async (name) => {
    const elsewhere = join(folder, '..', 'elsewhere')
    const photo = `${'a'.repeat(64)}.jpg`
    mkdirSync(elsewhere)
    writeFileSync(join(elsewhere, photo), 'x')
    await run()
    const link = join(out, name.replace('b.jpg', photo))
    rmSync(link, { recursive: true, force: true })
    symlinkSync(name === 'photos' ? elsewhere : join(elsewhere, photo), link)
    await expect(run()).rejects.toThrow('not of the page')
    expect(readFileSync(join(elsewhere, photo), 'utf8')).toBe('x')
  })
})

describe('a run', () => {
  it('that breaks off leaves a folder the next one takes', async () => {
    await store(folder, id)
    await run()
    approve()
    out = join(folder, '..', 'new')
    // sorted last: the first photo is written when this one breaks the run
    const broken = join(folder, 'inbox', 'ffffffff-ffff-4fff-bfff-ffffffffffff')
    mkdirSync(join(broken, 'photo.jpg'), { recursive: true })
    writeFileSync(join(broken, 'marks.json'), '')
    await expect(run()).rejects.toThrow('EISDIR')
    expect(photos()).toHaveLength(1)
    rmSync(broken, { recursive: true })
    await run()
    expect(photos()).toHaveLength(1)
  })

  it('tells what the owner has to look at', async () => {
    const other = randomUUID()
    expect(await run()).toEqual([
      '0 delete markers read.',
      expect.any(String),
      expect.stringContaining('the page is empty'),
    ])
    writeFileSync(join(folder, 'deleted', randomUUID()), '')
    writeFileSync(join(folder, 'deleted', '.DS_Store'), '')
    await store(folder, id, { rightsTo: ' erika  beispiel' })
    await store(folder, other, { rightsTo: 'Max Beispiel' })
    const lines = await publish()
    expect(lines).toEqual([
      '1 delete markers read.',
      expect.stringContaining(`Warning, ${other}: its sender gave the rights to another name`),
      expect.stringContaining('the same photo is on the page twice'),
      expect.stringContaining('2 photos on the page'),
    ])
  })

  it('prints a dry run before the command that publishes, which stops after a few deletes', async () => {
    await store(folder, id)
    const main = join(import.meta.dirname, '../src/index.ts')
    const printed = execFileSync(process.execPath, [main, folder, out], {
      env: { ...process.env, ...env },
      encoding: 'utf8',
    })
    const commands = printed.split('\n').filter((line) => line.startsWith('rclone'))
    expect(commands).toEqual([
      expect.stringMatching(/^rclone sync '.+\/page' <remote>:<public bucket> --exclude .DS_Store --dry-run$/),
      expect.stringMatching(/^rclone sync '.+\/page' <remote>:<public bucket> --exclude .DS_Store --max-delete 5$/),
    ])
  })
})
