/** The HTML of the public photo page and of the owner's own review page. Every text of a sender goes through `escaped`. */
import { createHash } from 'node:crypto'
import { formatNumber, localeOf } from '@rangefoundry/locale-format'
import { type Language, languageNames, type Translate } from '@rangefoundry/shotbook-texts'
import type { Shared } from './folder.ts'
import { de } from './text-de.ts'

/** A photo on a page: where its file is, and what is told of it. */
export interface Card extends Pick<Shared, 'marks' | 'month'> {
  src: string
  /** On the review page only: the line that approves the photo. */
  approval?: string
}

/** Who is responsible for the page. */
export interface Owner {
  name: string
  /** The address of their imprint. */
  imprint: string
}

const texts = {
  en: {
    title: 'Shotbook photos',
    intro: 'Target photos that users of Shotbook chose to show here, each with the hole marks they checked.',
    marks: 'Show the hole marks',
    photo: 'Photo of a target',
    by: 'Submitted by {name}',
    responsible: '{owner} is responsible for this page.',
    remove:
      'Is one of the photos yours? Delete it in the app under Settings > Shared photos: it leaves this page with the next update.',
    none: 'There are no photos yet.',
  },
  de,
} satisfies Partial<Record<Language, Record<string, string>>>

/** Tells a page folder of ours from any other folder. */
export const pageMark = '<meta name="generator" content="Shotbook photo page">'

type PageLanguage = keyof typeof texts
export const pageLanguages = ['en', 'de'] as const satisfies readonly PageLanguage[]
/** The file of the page in each language. */
export const pageFiles: Record<PageLanguage, string> = { en: 'index.html', de: 'de.html' }

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const escaped = (text: string): string => text.replaceAll(/[&<>"']/g, (c) => entities[c] ?? '')

const style = `
:root { color-scheme: light dark; font: 1rem/1.5 system-ui, sans-serif; }
body { max-width: 75rem; margin: 0 auto; padding: 1rem; overflow-wrap: anywhere; }
label, nav a, footer a { display: inline-flex; align-items: center; gap: .5rem; min-height: 2.75rem; }
input { width: 1.25rem; height: 1.25rem; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); gap: 1.5rem; }
figure { margin: 0; overflow: clip; }
figure div { position: relative; }
img { display: block; width: 100%; height: auto; }
svg { pointer-events: none; position: absolute; inset: 0; width: 100%; height: 100%; }
circle { fill: none; stroke: #00e5ff; stroke-width: 2px; vector-effect: non-scaling-stroke; paint-order: stroke; }
circle.edge { stroke: #000; stroke-width: 4px; }
body:has(#marks:not(:checked)) svg { display: none; }
code { user-select: all; }
`

/** The holes as rings, dark at the edge so that they show on paper and on black. */
function rings({ image, shots }: Shared['marks']): string {
  const each = (kind: string) =>
    shots
      .map(
        ({ x_px, y_px, diameter_px = image.width / 50 }) =>
          `<circle${kind} cx="${x_px}" cy="${y_px}" r="${diameter_px / 2}"/>`,
      )
      .join('')
  return `<svg viewBox="0 0 ${image.width} ${image.height}" aria-hidden="true">${each(' class="edge"')}${each('')}</svg>`
}

const monthText = (month: string, language: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(localeOf(language), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

function figure(
  { marks, month, src, approval }: Card,
  { language, t, faces }: { language: PageLanguage; t: Translate; faces: ReadonlyMap<string, string> },
): string {
  const text = texts[language]
  const { submittedBy, target, caliberMm, image, shots } = marks
  const face = target === undefined ? undefined : faces.get(target)
  const lines = [
    face,
    t('count.shots', { n: shots.length }),
    caliberMm && `${t('photo.diameter')}: ${formatNumber(caliberMm, 2, language)} mm`,
    month && monthText(month, language),
  ]
  // isolated: a name written from right to left must not turn the text around it
  const by =
    submittedBy &&
    text.by
      .split('{name}')
      .map(escaped)
      .join(`<bdi>${escaped(submittedBy)}</bdi>`)
  const about = [...lines.filter((line) => typeof line === 'string').map(escaped), ...(by ? [by] : [])]
  return `<figure><div><a href="${escaped(src)}"><img src="${escaped(src)}" width="${image.width}" height="${image.height}" loading="lazy" alt="${escaped(face ? `${text.photo}: ${face}` : text.photo)}"></a>${rings(marks)}</div>
<figcaption>${about.join('<br>')}${approval ? `<br><code>${escaped(approval)}</code>` : ''}</figcaption></figure>`
}

/** Nothing but the page's own pictures and its style may load, whatever a text holds. */
const policy = `default-src 'none'; img-src 'self'; style-src 'sha256-${createHash('sha256').update(style).digest('base64')}'; base-uri 'none'; form-action 'none'`

function html(language: PageLanguage, title: string, body: string): string {
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
${pageMark}
<title>${escaped(title)}</title>
<style>${style}</style>
</head>
<body>
<h1>${escaped(title)}</h1>
${body}
</body>
</html>
`
}

const marksSwitch = (language: PageLanguage) =>
  `<p><label><input type="checkbox" id="marks" checked> ${escaped(texts[language].marks)}</label></p>`

/** The public page in one language. */
export function publicPage(
  cards: readonly Card[],
  { owner, ...shown }: { language: PageLanguage; t: Translate; faces: ReadonlyMap<string, string>; owner: Owner },
): string {
  const { language, t } = shown
  const text = texts[language]
  const others = pageLanguages.filter((other) => other !== language)
  return html(
    language,
    text.title,
    `<nav>${others.map((other) => `<a href="${pageFiles[other]}" lang="${other}" hreflang="${other}">${languageNames[other]}</a>`).join(' ')}</nav>
<p>${escaped(text.intro)}</p>
${cards.length > 0 ? marksSwitch(language) : `<p>${escaped(text.none)}</p>`}
<main>
${cards.map((card) => figure(card, shown)).join('\n')}
</main>
<footer><p>${escaped(text.remove)}</p>
<p>${escaped(text.responsible.replace('{owner}', () => owner.name))} <a href="${escaped(owner.imprint)}" rel="noreferrer">${escaped(t('imprint.title'))}</a></p></footer>`,
  )
}

/** The page on which the owner looks at the photos that wait for approval; it stays in the download folder. */
export function reviewPage(
  cards: readonly Card[],
  shown: { t: Translate; faces: ReadonlyMap<string, string> },
): string {
  return html(
    'en',
    'Photos to approve',
    `<p>Do not publish this page. To approve a photo with its name, copy the line below it into approved.txt next to this file, then run the command again. Look for faces, names, number plates and places.</p>
${marksSwitch('en')}
<main>
${cards.map((card) => figure(card, { ...shown, language: 'en' })).join('\n')}
</main>`,
  )
}
