import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Every hole has its mark in the right place, so you can trust the numbers.',
  steps: [
    {
      text: 'Use a fresh target and lay the paper flat. The app can take torn paper, tape and pen marks for holes.',
    },
    {
      text: 'Take the photo straight from the front, in even light, with one whole target in view. On a phone, follow the hint below the outline.',
      pictures: [
        { name: 'good', caption: '**✓ Good**' },
        { name: 'cut', caption: '**✗** cut off' },
        { name: 'angle', caption: '**✗** at an angle' },
        { name: 'glare', caption: '**✗** glare, shadow' },
        { name: 'blur', caption: '**✗** blurred' },
        { name: 'pasters', caption: '**✗** torn, pasted' },
      ],
    },
    {
      text: 'Choose your {setup.cartridge} at the top. Now the app knows how large the holes are, and searches again if that helps. If it suggests a size, confirm it only if it is that of your bullet.',
    },
    {
      text: '**The search misses holes, even on good photos.** Go through your shots one by one. In {mode.add}, tap each hole without a ring. Rest your finger on it to see it larger.',
      pictures: [{ name: 'missed', caption: 'One hole has no ring yet: tap it.' }],
    },
    {
      text: 'A dashed ring is unsure. Tap it, then {photo.isHole} or {photo.deleteMark}.',
    },
    {
      text: 'Count once more, then tap {photo.addShots 5}.',
      see: 'your shots on your photo.',
    },
  ],
  trouble: [
    '**Holes that touch** can share a ring or have none. Tap {photo.scaleAndHoles}, type how many shots there are and tap {photo.searchAgain}. A new search keeps the marks you placed, moved or confirmed.',
    '**Two shots through one hole:** tap the ring of that hole, then {photo.markAgain}.',
    '**Some target faces have the same rings in another size.** Tap {setup.face}, then the one you shot. If the shots are saved already, the app asks whether to measure them again on their photo.',
    '**The hole search loads once,** about 0.8 MB: by itself soon after the app opens, or with your first photo, which then takes a little longer. After that, photos work offline too.',
  ],
}
