import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Photograph your paper target, check the marks, and you know the size of your group.',
  steps: [
    {
      text: 'Open {nav.sessions} and tap {camera.take}.',
      note: 'Got a photo already, or sitting at a computer? Tap {photo.choose}. The first time, Shotbook explains the camera: tap {continue}, then allow it. No target at hand? On the empty first screen, tap {example.try}.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Fit the whole target into the outline, then tap the round button.',
      note: 'Hold the phone straight in front of the target. From the side, the sizes can come out wrong.',
      see: 'your photo, with a mark on each hole Shotbook found.',
      pictures: [
        { name: 'camera', caption: '**✓** whole target, straight on' },
        { name: 'cut', caption: '**✗** cut off' },
        { name: 'angle', caption: '**✗** at an angle' },
      ],
    },
    {
      text: 'Below the photo, say which pictures show a hole.',
      note: 'Shotbook is not sure about these marks, so they do not count yet. For one picture, tap {photo.isHole} or {photo.noneHoles 1}. With several, first tap each that shows no hole, then the button with the answer. Marks off the rings are crossed out already: tap one only if it is a hole. No pictures? Then there is nothing to check.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tap each hole that has no mark.',
      note: 'Shotbook marks the holes, but it misses some. So go through your shots one by one, with the paper beside you, and add any it missed.',
      see: 'as many marks as you fired shots.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Below the photo, check which target face is chosen.',
      note: 'Is it not the one you shot? Tap {photo.changeValues}, then yours. The size of your group depends on it.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Tap {photo.addShots 5}.',
      note: 'Your button shows your own number. Above it stand your rings and the size of your group. You can add the distance and the cartridge later. Saving confirms the target face and the other values that stand there. Is something wrong? Tap {photo.changeValues}.',
      see: 'your group, with the ring value or the number on each shot.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Read {stat.extremeSpread} at the top.',
      note: 'That is your group size: the distance between the two shots farthest apart, from centre to centre.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Good to know',
    points: [
      '**On a computer,** you can also drop the photo on the page.',
      '**Several photos?** Choose them together. Each becomes a group of its own, in the session of the day it was taken. Say once what holds for all of them. The small pictures at the top lead to each photo. After the last one you see the session. Under {session.open} stands what is not confirmed yet: one tap sets it for all targets. Is only the cartridge missing, and the score already stands? Then {score.chooseCartridge} is beside the score. Have you shot the same target before? Then {session.useThese} takes over what you shot with last time.',
    ],
  },
  trouble: [
    '**There is a mark, but no hole.** Tap the mark, then {photo.deleteMark}.',
    '**No target face was found.** Tap {setup.face}, choose yours and tap {scale.fitFace}.',
    '**Your target face does not fit, or is not in the list.** Use {scale.twoPoints}: tap both ends of a distance you know, such as an edge of the paper, then your point of aim. Type the distance and tap {scale.use}.',
    '**You have no photo.** Tap {sessions.withoutPhoto}, then the place of each shot. On a phone with sessions, you find {sessions.withoutPhoto} in the ⋮ menu.',
  ],
}
