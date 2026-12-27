import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Każda przestrzelina ma znak we właściwym miejscu, więc możesz ufać wartościom.',
  steps: [
    {
      text: 'Weź nową tarczę i połóż papier płasko.',
      note: 'Połóż ją na jednolitym, matowym podłożu, nie na innej tarczy. Za nią nie powinno być nic ciemnego: widać to przez przestrzeliny, a te w czarnym polu trudno wtedy dostrzec. Rozdarty papier, taśmę i kreski długopisem Shotbook może wziąć za przestrzeliny.',
      pictures: [
        { name: 'light', caption: '**✓** dobrze widać' },
        { name: 'dark', caption: '**✗** ciemne tło' },
      ],
    },
    {
      text: 'Zrób zdjęcie na wprost, przy równomiernym świetle.',
      note: 'W kadrze ma być jedna cała tarcza. W telefonie pomoże Ci wskazówka pod obrysem.',
      pictures: [
        { name: 'good', caption: '**✓** dobra' },
        { name: 'cut', caption: '**✗** ucięta' },
        { name: 'angle', caption: '**✗** pod kątem' },
        { name: 'glare', caption: '**✗** odblask lub cień' },
        { name: 'blur', caption: '**✗** nieostra' },
        { name: 'pasters', caption: '**✗** rozdarta, zaklejona' },
      ],
    },
    {
      text: 'Na górze wybierz swój {setup.cartridge}.',
      note: 'Teraz Shotbook wie, jak duże są przestrzeliny, i szuka ponownie, jeśli to pomaga. Jeśli zaproponuje rozmiar, potwierdź go tylko wtedy, gdy to rozmiar Twojego pocisku.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'W trybie {mode.add} stuknij każdą przestrzelinę, która nie ma znaku.',
      note: 'Shotbook zaznacza przestrzeliny, ale niektóre pomija, także na dobrych zdjęciach. Przejrzyj więc swoje strzały jeden po drugim. Przytrzymaj palec na przestrzelinie, żeby zobaczyć ją w powiększeniu; to zawsze dodaje nowy znak, także obok innego lub na nim.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Jakiś znak ma przerywaną linię? Stuknij go i zdecyduj.',
      note: 'Tego Shotbook nie jest pewien, więc znak jeszcze się nie liczy. Stuknij {photo.isHole} lub {photo.deleteMark}.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Policz jeszcze raz, a potem stuknij {photo.addShots 5}.',
      see: 'swoje strzały na zdjęciu.',
    },
  ],
  trouble: [
    '**Przestrzeliny się stykają.** Mogą mieć wspólny znak albo nie mieć żadnego. Stuknij {photo.howMany} i wybierz liczbę. Potem stuknij tam, gdzie są pozostałe, także na znaku. Wielu strzałów w jednej rozdartej przestrzelinie Shotbook nie rozróżni: rób zdjęcia między seriami albo weź nową tarczę.',
    '**Dwa strzały w jednej przestrzelinie.** Stuknij jej znak, a potem {photo.markAgain}.',
    '**Shotbook wybrał złą tarczę.** Niektóre mają te same pierścienie w innym rozmiarze. Stuknij {setup.face}, a potem tę, do której strzelasz. Jeśli strzały są już zapisane, Shotbook zapyta, czy zmierzyć je ponownie na ich zdjęciu.',
    '**Przy pierwszym zdjęciu trwa to trochę dłużej.** Model do wyszukiwania przestrzelin pobiera się raz, około 0,8 MB: sam, krótko po otwarciu Shotbooka, albo przy pierwszym zdjęciu. Potem zdjęcia działają też bez połączenia.',
  ],
}
