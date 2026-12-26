import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Każda przestrzelina ma znak we właściwym miejscu, więc możesz ufać wartościom.',
  steps: [
    {
      text: 'Weź świeżą tarczę i połóż papier płasko. Rozdarty papier, taśmę i ślady długopisu aplikacja może wziąć za przestrzeliny.',
    },
    {
      text: 'Zrób zdjęcie na wprost, w równym świetle, z jedną całą tarczą w kadrze. W telefonie stosuj się do wskazówki pod obrysem.',
      pictures: [
        { name: 'good', caption: '**✓ Dobrze**' },
        { name: 'cut', caption: '**✗** ucięte' },
        { name: 'angle', caption: '**✗** pod kątem' },
        { name: 'glare', caption: '**✗** odblask, cień' },
        { name: 'blur', caption: '**✗** nieostre' },
        { name: 'pasters', caption: '**✗** rozdarte, zaklejone' },
      ],
    },
    {
      text: 'Na górze wybierz swój {setup.cartridge}. Teraz aplikacja wie, jak duże są przestrzeliny, i szuka ponownie, jeśli to pomaga. Jeśli zaproponuje rozmiar, potwierdź go tylko wtedy, gdy się zgadza.',
    },
    {
      text: '**Wyszukiwanie pomija przestrzeliny, także na dobrych zdjęciach.** Przejrzyj swoje strzały jeden po drugim. W trybie {mode.add} stuknij każdą przestrzelinę bez kółka. Przytrzymaj na niej palec, żeby zobaczyć ją większą.',
      pictures: [{ name: 'missed', caption: 'Jedna przestrzelina nie ma jeszcze kółka: stuknij ją.' }],
    },
    {
      text: 'Przerywane kółko jest niepewne. Stuknij je, a potem {photo.isHole} lub {photo.deleteMark}.',
    },
    {
      text: 'Policz jeszcze raz i stuknij {photo.addShots 5}.',
      see: 'swoje strzały na swoim zdjęciu.',
    },
  ],
  trouble: [
    '**Stykające się przestrzeliny** mogą mieć wspólne kółko albo żadnego. Stuknij {photo.scaleAndHoles}, wpisz liczbę strzałów i stuknij {photo.searchAgain}. Nowe wyszukiwanie zachowuje znaki dodane, przesunięte lub potwierdzone przez Ciebie.',
    '**Dwa strzały przez jeden otwór:** stuknij kółko tej przestrzeliny, a potem {photo.markAgain}.',
    '**Niektóre tarcze mają te same pierścienie w innym rozmiarze.** Stuknij {setup.face}, a potem tę, do której był strzał. Jeśli strzały są już zapisane, aplikacja zapyta, czy zmierzyć je ponownie na ich zdjęciu.',
    '**Wyszukiwanie przestrzelin pobiera się raz,** około 0,8 MB: samo, krótko po otwarciu aplikacji, albo przy pierwszym zdjęciu, które trwa wtedy trochę dłużej. Potem zdjęcia działają też bez połączenia.',
  ],
}
