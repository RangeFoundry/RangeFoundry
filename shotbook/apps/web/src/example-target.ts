/** What the example target is shot with, which scripts/example.ts draws. */
import { si } from '@rangefoundry/units'

export const exampleTarget = {
  cartridgeId: '22-long-rifle',
  faceId: 'issf-50m-rifle',
  distance: si<'length'>(50),
}
