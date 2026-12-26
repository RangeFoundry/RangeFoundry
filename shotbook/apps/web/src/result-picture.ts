/** Draws the result of a group as one picture: the target as the app draws it, and under it words. Always on white, so that it reads the same in every chat. */

import { cleanPhoto } from '@rangefoundry/photo-sharing'

/** What stands under the target. */
export interface ResultWords {
  values: readonly { label: string; value: string; subs: readonly string[] }[]
  /** Shots that do not count, and how far to trust the values. */
  marks: readonly string[]
  /** What it was shot with, and when. */
  about: readonly string[]
}

/** px; a chat shows it about a third as large. */
const width = 1080
/** A tall face gets no taller than this, with room beside it. */
const tallest = 1350
const margin = 48
const ink = '#212529'
const grey = '#495057'

const maker = 'Shotbook by RangeFoundry'

async function load(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

/** `drawn` as a picture of its own, `w` px wide and without its photo: its colours in place of the variables of the page, and its lines as thick for their picture as they are on the screen. */
function standalone(drawn: SVGSVGElement, w: number, h: number): string {
  const style = getComputedStyle(drawn)
  const svg = drawn.cloneNode(true)
  if (!(svg instanceof SVGSVGElement)) throw new Error('No drawing.')
  /** What one px of the screen is in the drawing. */
  const px = drawn.viewBox.baseVal.width / Number.parseFloat(style.width)
  for (const image of svg.querySelectorAll('image')) image.remove()
  // browsers differ in what "non-scaling" is relative to in a picture
  for (const line of svg.querySelectorAll('[vector-effect]')) {
    line.removeAttribute('vector-effect')
    for (const name of ['stroke-width', 'stroke-dasharray']) {
      const sizes = line.getAttribute(name)
      if (sizes)
        line.setAttribute(
          name,
          sizes
            .split(/[ ,]+/)
            .map((size) => Number(size) * px)
            .join(' '),
        )
    }
  }
  svg.setAttribute('width', `${w}`)
  svg.setAttribute('height', `${h}`)
  svg.setAttribute('style', `font-family: ${style.fontFamily.replaceAll('"', "'")}`)
  return new XMLSerializer()
    .serializeToString(svg)
    .replaceAll(/var\((--[\w-]+)\)/g, (_, name: string) => style.getPropertyValue(name).trim())
}

/** `text` in lines of at most `most` px. */
function wrapped(context: CanvasRenderingContext2D, text: string, most: number): string[] {
  const lines: string[] = []
  const fits = (line: string) => context.measureText(line).width <= most
  for (const word of text.split(' ')) {
    const longer = [lines.at(-1), word].join(' ')
    if (lines.length > 0 && fits(longer)) {
      lines[lines.length - 1] = longer
      continue
    }
    // a word wider than a line, such as the id of an unknown cartridge, goes on in the next one
    let rest = word
    while (!fits(rest)) {
      let n = rest.length - 1
      while (n > 1 && !fits(rest.slice(0, n))) n -= 1
      lines.push(rest.slice(0, n))
      rest = rest.slice(n)
    }
    lines.push(rest)
  }
  return lines
}

interface Line {
  text: string
  font: string
  colour: string
  x: number
  /** Its base line. */
  y: number
}

interface Look {
  bold?: boolean
  colour?: string
  x?: number
  /** Where its lines end at the latest. */
  right?: number
}

/** The words as lines from `top` on, and where they end. */
function linesOf(context: CanvasRenderingContext2D, words: ResultWords, family: string, top: number) {
  const lines: Line[] = []
  /** Adds `text` under `y`; the new end. */
  const write = (text: string, size: number, y: number, look: Look = {}) => {
    const { bold = false, colour = ink, x = margin, right = width - margin } = look
    const font = `${bold ? 700 : 400} ${size}px ${family}`
    context.font = font
    let end = y
    for (const line of wrapped(context, text, right - x)) {
      end += size * 1.3
      lines.push({ text: line, font, colour, x, y: end - size * 0.3 })
    }
    return end
  }
  let y = top + margin / 2
  const from = y
  /** px; from 1000 mm on a size needs more room. */
  const large = words.values.some(({ value }) => value.length > 9) ? 70 : 80
  // the first one is a count, and a size is the widest
  const columns = words.values.length > 2 ? [margin, 240, 590] : [margin, 348]
  words.values.forEach(({ label, value, subs }, i) => {
    const x = columns[i] ?? margin
    const next = columns[i + 1]
    const place = { x, right: next ? next - 24 : width - margin }
    let end = write(value, large, write(label, 38, from, { ...place, colour: grey }), { ...place, bold: true })
    for (const sub of subs) end = write(sub, 38, end, { ...place, colour: grey })
    y = Math.max(y, end)
  })
  for (const text of words.marks) y = write(text, 38, y + 10, { bold: true })
  y += 10
  for (const text of words.about) y = write(text, 42, y + 6)
  return { lines, end: write(maker, 32, y + 16, { colour: grey }) + margin / 2 }
}

/** The picture as a JPEG. Its pixels are drawn anew, so nothing that a photo file holds beside them goes with it. */
export async function resultPicture(drawn: SVGSVGElement, words: ResultWords): Promise<Blob> {
  const { x, y, width: w, height: h } = drawn.viewBox.baseVal
  const scale = Math.min(width / w, tallest / h)
  const [targetWidth, targetHeight] = [Math.round(w * scale), Math.round(h * scale)]
  const left = (width - targetWidth) / 2
  const photo = drawn.querySelector('image')
  // hidden as long as it has not loaded: then the drawing stands in its place
  const behind = photo && photo.getAttribute('visibility') !== 'hidden' ? await load(photo.href.baseVal) : undefined
  const xml = standalone(drawn, targetWidth, targetHeight)
  const target = await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`)

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas.')
  const { lines, end } = linesOf(context, words, getComputedStyle(drawn).fontFamily, targetHeight)
  canvas.width = width
  canvas.height = Math.ceil(end)
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#f1f3f5'
  context.fillRect(0, 0, width, targetHeight)
  if (photo && behind) {
    const at = (length: SVGAnimatedLength) => length.baseVal.value * scale
    context.save()
    context.beginPath()
    context.rect(left, 0, targetWidth, targetHeight)
    context.clip()
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      behind,
      left + at(photo.x) - x * scale,
      at(photo.y) - y * scale,
      at(photo.width),
      at(photo.height),
    )
    context.restore()
  }
  context.drawImage(target, left, 0, targetWidth, targetHeight)
  for (const line of lines) {
    context.font = line.font
    context.fillStyle = line.colour
    context.fillText(line.text, line.x, line.y)
  }
  const jpeg = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', 0.9)
  })
  // Safari writes an EXIF part of its own
  const clean = jpeg && (await cleanPhoto(jpeg))
  if (!clean) throw new Error('No picture.')
  return clean
}
