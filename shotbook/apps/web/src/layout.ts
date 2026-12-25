/** What the window has room for. */
import { useMediaQuery } from '@mantine/hooks'

const now = { getInitialValueInEffect: false }

/** px of `n` rem: the em of a media query does not grow with the text of the page. */
const rem = (n: number) => `${n * (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)}px`

/** A phone held sideways has no height to spare for a bar with the places: they are in the header. In px, as the bars are. */
export const useLow = (): boolean => useMediaQuery('(min-width: 560px) and (max-height: 500px)', false, now)

/** `side`: the target stands beside the rest of its group, from where the rail of places shows, or on a phone held sideways. `low`: such a phone, on which every line counts. Large text has no room beside the target. The same two as in app.css, but for that. */
export function useGroupLayout(): { side: boolean; low: boolean } {
  const low = useMediaQuery(`(min-width: 35em) and (min-width: ${rem(35)}) and (max-height: 31.25em)`, false, now)
  const roomy = useMediaQuery(`(min-width: ${rem(48)})`, false, now)
  return { side: low || roomy, low }
}
