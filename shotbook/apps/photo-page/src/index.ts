/** `node src/index.ts <download folder> <page folder>`: builds the public photo page. See README.md. */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { parseArgs } from 'node:util'
import { loadTargetFaces } from '@rangefoundry/range-catalog'
import { loadTranslate } from '@rangefoundry/shotbook-texts'
import { judge, readApprovals, readDeleted } from './folder.ts'
import { type Card, type Owner, pageFiles, pageLanguages, pageMark, publicPage, reviewPage } from './page.ts'

const photoName = /^[0-9a-f]{64}\.jpg$/
/** What the Finder leaves in a folder; the printed command does not publish it. */
const ignored = '.DS_Store'

const isWithin = (inner: string, outer: string) => relative(outer, inner).split(sep)[0] !== '..'

/** A name without the differences of case and spaces. */
const plain = (name: string) => name.normalize('NFKC').toLowerCase().replaceAll(/\s+/g, ' ').trim()

/** The names in the folder `at` that are not of the page; so is any link, as writes and deletes would follow it. */
const strangers = (at: string, isKnown: (name: string) => boolean) =>
  readdirSync(at, { withFileTypes: true })
    .filter((entry) => entry.isSymbolicLink() || !(isKnown(entry.name) || entry.name === ignored))
    .map(({ name }) => name)

/** Everything in the page folder gets published and old photos there are deleted, so only a page of ours may lie there. */
function checkOut(folder: string, out: string): void {
  const [from, to] = [realpathSync(folder), realpathSync(out)]
  if (isWithin(from, to) || isWithin(to, from)) throw new Error('The page folder and the download must lie apart.')
  const known = new Set([...Object.values(pageFiles), 'photos'])
  const photos = join(out, 'photos')
  const others = [
    ...strangers(out, (name) => known.has(name)),
    ...(existsSync(photos) ? strangers(photos, (name) => photoName.test(name)) : []),
  ]
  if (others.length > 0)
    throw new Error(`${out} holds files that are not of the page: ${others.join(', ')}. Use a folder of its own.`)
  const index = join(out, pageFiles.en)
  const isOurs = existsSync(index) && readFileSync(index, 'utf8').includes(pageMark)
  if (!isOurs && readdirSync(out).some((name) => name !== ignored))
    throw new Error(`${out} is not empty, and its ${pageFiles.en} is not of this page. Use a folder of its own.`)
}

/** Who is responsible, from the values the app is built with. */
function ownerFrom(env: Record<string, string | undefined>): Owner {
  const name = env['VITE_IMPRINT_NAME']?.trim()
  const imprint = env['IMPRINT_URL']
  if (!name) throw new Error('VITE_IMPRINT_NAME is missing: who is responsible for the page (README.md).')
  if (!imprint || !URL.canParse(imprint) || new URL(imprint).protocol !== 'https:')
    throw new Error('IMPRINT_URL has to be the https address of the imprint in the app (README.md).')
  return { name, imprint }
}

/** Writes the photos that may be shown into `out`; returns them and those that wait for approval. */
function readPhotos(
  folder: string,
  out: string,
  { known, owner, log }: { known: Parameters<typeof judge>[2]; owner: Owner; log: (line: string) => void },
): { shown: Card[]; waiting: Card[] } {
  const shown: Card[] = []
  const waiting: Card[] = []
  const ids = readdirSync(join(folder, 'inbox')).filter((name) => name !== ignored)
  for (const id of ids.toSorted()) {
    const verdict = judge(folder, id, known)
    const { rightsTo } = ('show' in verdict ? verdict.show : verdict.toReview)?.marks ?? {}
    if (rightsTo !== undefined && plain(rightsTo) !== plain(owner.name))
      log(`Warning, ${id}: its sender gave the rights to another name than VITE_IMPRINT_NAME.`)
    if ('show' in verdict) {
      const { marks, month, photo } = verdict.show
      const src = `photos/${createHash('sha256').update(photo).digest('hex')}.jpg`
      if (shown.some((card) => card.src === src))
        log(`Warning, ${id}: the same photo is on the page twice, and stays when only one of them is deleted.`)
      writeFileSync(join(out, src), photo)
      shown.push({ marks, month, src })
    } else {
      log(`Left out ${id}: ${verdict.leftOut}`)
      if (verdict.toReview) waiting.push({ ...verdict.toReview, src: `inbox/${id}/photo.jpg` })
    }
  }
  return { shown, waiting }
}

/** Builds the page of the download `folder` in `out` and the review page in `folder`; tells `log` what it left out. */
export async function build(
  folder: string,
  out: string,
  { env, log }: { env: Record<string, string | undefined>; log: (line: string) => void },
): Promise<void> {
  const owner = ownerFrom(env)
  const known = { deleted: readDeleted(folder), approvals: readApprovals(folder) }
  mkdirSync(out, { recursive: true })
  checkOut(folder, out)
  const faces = new Map((await loadTargetFaces()).map((face) => [face.id, face.name]))
  const write = async (cards: readonly Card[]) => {
    for (const language of pageLanguages) {
      const page = publicPage(cards, { language, t: await loadTranslate(language), faces, owner })
      writeFileSync(join(out, pageFiles[language]), page)
    }
  }
  // before the first photo: a run that breaks off must leave a folder the next one knows as its own
  if (!existsSync(join(out, pageFiles.en))) await write([])
  mkdirSync(join(out, 'photos'), { recursive: true })
  log(`${known.deleted.size} delete markers read.`)

  const { shown, waiting } = readPhotos(folder, out, { known, owner, log })

  // newest first; within a month by file, so that the order tells no more than the month
  shown.sort((a, b) => (b.month ?? '').localeCompare(a.month ?? '') || a.src.localeCompare(b.src))
  await write(shown)
  const kept = new Set(shown.map((card) => card.src))
  for (const name of readdirSync(join(out, 'photos')))
    if (photoName.test(name) && !kept.has(`photos/${name}`)) rmSync(join(out, 'photos', name))
  writeFileSync(join(folder, 'review.html'), reviewPage(waiting, { t: await loadTranslate('en'), faces }))

  log(`${shown.length} photos on the page, ${waiting.length} to approve in ${join(folder, 'review.html')}`)
  if (shown.length === 0) log('Warning: the page is empty. Publishing it takes every photo off the public page.')
}

if (import.meta.main) {
  const { positionals } = parseArgs({ allowPositionals: true })
  const [folder, out] = positionals
  if (!folder || !out || positionals.length > 2 || !existsSync(join(folder, 'inbox'))) {
    console.error('Usage: node src/index.ts <download folder with inbox/ and deleted/> <page folder>')
    process.exit(2)
  }
  await build(folder, out, { env: process.env, log: console.log })
  const quoted = `'${realpathSync(out).replaceAll("'", String.raw`'\''`)}'`
  const sync = `rclone sync ${quoted} <remote>:<public bucket> --exclude ${ignored}`
  console.log(`Nothing is published yet. This shows what publishing would change, in a bucket that holds only this page:
${sync} --dry-run
When it lists only files of this page, publish. Raise the limit only when the list shows more deletes that are right:
${sync} --max-delete 5`)
}
