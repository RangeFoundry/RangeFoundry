import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Every hole has its mark in the right place, so you can trust the numbers.',
  steps: [
    {
      text: 'Use a fresh target and lay the paper flat.',
      note: 'Lay it on a plain, matte surface, not on another target. Nothing dark should be behind it: it shows through the holes, and those in the black are then hard to see. Shotbook can take torn paper, tape and pen strokes for holes.',
      pictures: [
        { name: 'light', caption: '**✓** easy to see' },
        { name: 'dark', caption: '**✗** dark behind it' },
      ],
    },
    {
      text: 'Take the photo straight from the front, in even light.',
      note: 'Have one whole target in view. On a phone, the hint below the outline helps you.',
      pictures: [
        { name: 'good', caption: '**✓** good' },
        { name: 'cut', caption: '**✗** cut off' },
        { name: 'angle', caption: '**✗** at an angle' },
        { name: 'glare', caption: '**✗** glare or shadow' },
        { name: 'blur', caption: '**✗** blurred' },
        { name: 'pasters', caption: '**✗** torn, pasted' },
      ],
    },
    {
      text: 'Below the photo, say which pictures show a hole.',
      note: 'Shotbook is not sure about these marks, so they do not count yet. For one picture, tap {photo.isHole} or {photo.noneHoles 1}. With several, first tap each that shows no hole, then the button with the answer. Marks off the rings are crossed out already: tap one only if it is a hole. No pictures? Then there is nothing to check.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tap each hole that has no mark.',
      note: 'Shotbook marks the holes, but it misses some, even on good photos. So go through your shots one by one. Rest your finger on a hole to see it larger; that also sets a new mark right beside another.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Check the size of the holes.',
      note: 'Shotbook scores with the size it reads from the photo, or with a usual one. It only names the size where another one would give other rings. Is it not yours? Tap {photo.changeValues} and choose your {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Count once more, then tap {photo.addShots 5}.',
      see: 'your shots on your photo.',
    },
  ],
  trouble: [
    '**Holes touch each other.** They can share a mark or have none. Tap {photo.oneMissing} below the photo and choose the number of shots. Then tap where the others are. If a mark is there already, tap {photo.markAgain}. Shotbook cannot tell many shots in one torn hole apart: take a photo between the series, or use a new target.',
    '**Two shots went through one hole.** Tap the mark of that hole, then {photo.markAgain}.',
    '**Shotbook chose the wrong target face.** Some have the same rings in another size. Below the photo, tap {photo.changeValues} next to the face, then the one you shot. If the shots are saved already, choose it under {setup.statistics}: Shotbook asks whether to measure them again on their photo.',
    '**The first photo takes a little longer.** The hole search loads once, about 1.6 MB: by itself soon after Shotbook opens, or with your first photo. After that, photos work offline too.',
  ],
}
