import type { Group } from '@rangefoundry/session-model'

/** Whether `group` already holds each of `velocities` (m/s), to a tenth of a m/s; each one of the group's counts for one of them. */
export function alreadyHeld(group: Group, velocities: readonly number[]): boolean[] {
  const held = (group.velocities ?? []).map((r) => r.velocity.toFixed(1))
  return velocities.map((v) => {
    const at = held.indexOf(v.toFixed(1))
    if (at >= 0) held.splice(at, 1)
    return at >= 0
  })
}
