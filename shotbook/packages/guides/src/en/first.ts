import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'One photo of your paper target gives you the size of your group.',
  steps: [
    {
      text: 'Open {nav.sessions} and tap {camera.take} or {photo.choose}. The first time, the app explains the camera: tap {continue}, then allow it. On a computer, choose a photo file or drop it on the page. Choose several photos, and each becomes a group of its own, in the session of the day it was taken.',
    },
    {
      text: 'Hold the phone straight in front of the target. Fit the whole target into the outline and tap the round button.',
      see: 'your photo, with a ring around each hole the app found.',
    },
    {
      text: 'Compare the photo with your paper. **The search misses holes.** Tap each hole that has no ring. A dashed ring with a question mark does not count yet: tap it, then {photo.isHole} or {photo.deleteMark}.',
      see: 'as many marks as you fired shots.',
    },
    {
      text: 'Look at {setup.face}. If it is not the target you shot, tap it and choose yours. The group size depends on it.',
    },
    {
      text: 'Tap {photo.addShots 5}, with your own number. If the app asks about the target face or the scale, check it and say yes.',
      see: 'your group, with a number beside each shot.',
    },
    {
      text: 'Read {stat.extremeSpread} at the top. That is your group size: the distance between the two shots farthest apart, from centre to centre.',
    },
  ],
  trouble: [
    '**A ring where there is no hole:** choose {delete}, then tap the ring.',
    '**No target face found:** tap {setup.face}, choose yours and tap {scale.fitFace}. Or use {scale.twoPoints}: tap both ends of a distance you know, such as an edge of the paper, then your point of aim. Type the distance and tap {scale.use}.',
    '**No photo:** tap {sessions.withoutPhoto} and {session.addGroup}, then the place of each shot. On a phone with sessions, the first one is in the ⋮ menu.',
  ],
}
