/** What the window has room for. */
import { useMediaQuery } from '@mantine/hooks'

const now = { getInitialValueInEffect: false }

/** A phone held sideways has no height to spare for a bar with the places: they are in the header. In px, as the bars are. */
export const useLow = (): boolean => useMediaQuery('(min-width: 560px) and (max-height: 500px)', false, now)

/** `side`: the target stands beside the rest of its group, from where the rail of places shows, or on a phone held sideways. `low`: such a phone, on which every line counts. The same two as in app.css. */
export function useGroupLayout(): { side: boolean; low: boolean } {
  const low = useMediaQuery('(min-width: 35em) and (max-height: 31.25em)', false, now)
  const roomy = useMediaQuery('(min-width: 48em)', false, now)
  return { side: low || roomy, low }
}
