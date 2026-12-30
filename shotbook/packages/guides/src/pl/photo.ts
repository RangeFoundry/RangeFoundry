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
      text: 'Pod zdjęciem wskaż, na których obrazkach jest przestrzelina.',
      note: 'Tych znaków Shotbook nie jest pewien, więc jeszcze się nie liczą. Przy jednym obrazku stuknij {photo.isHole} lub {photo.noneHoles 1}. Gdy jest ich kilka, stuknij najpierw każdy, na którym nie ma przestrzeliny, a potem przycisk z odpowiedzią. Znaki poza pierścieniami są już przekreślone: stuknij je tylko wtedy, gdy jest tam przestrzelina. Nie ma obrazków? Wtedy nie ma czego sprawdzać.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Stuknij każdą przestrzelinę, która nie ma znaku.',
      note: 'Shotbook zaznacza przestrzeliny, ale niektóre pomija, także na dobrych zdjęciach. Przejrzyj więc swoje strzały jeden po drugim. Przytrzymaj palec na przestrzelinie, żeby zobaczyć ją w powiększeniu; to dodaje nowy znak, także tuż obok innego.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Sprawdź rozmiar przestrzelin.',
      note: 'Shotbook liczy punkty dla rozmiaru, który odczyta ze zdjęcia, albo dla typowego. Podaje go tylko wtedy, gdy inny rozmiar dałby inne punkty. To nie Twój? Stuknij {photo.changeValues} i wybierz swój {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Policz jeszcze raz, a potem stuknij {photo.addShots 5}.',
      see: 'swoje strzały na zdjęciu.',
    },
  ],
  trouble: [
    '**Przestrzeliny się stykają.** Mogą mieć wspólny znak albo nie mieć żadnego. Pod zdjęciem stuknij {photo.oneMissing} i wybierz liczbę strzałów. Potem stuknij tam, gdzie są pozostałe. Jeśli jest tam już znak, stuknij {photo.markAgain}. Wielu strzałów w jednej rozdartej przestrzelinie Shotbook nie rozróżni: rób zdjęcia między seriami albo weź nową tarczę.',
    '**Dwa strzały w jednej przestrzelinie.** Stuknij jej znak, a potem {photo.markAgain}.',
    '**Shotbook wybrał złą tarczę.** Niektóre mają te same pierścienie w innym rozmiarze. Pod zdjęciem stuknij {photo.changeValues} obok tarczy, a potem tę, do której strzelasz. Jeśli strzały są już zapisane, wybierz ją w polu {setup.statistics}: Shotbook zapyta, czy zmierzyć je ponownie na ich zdjęciu.',
    '**Przy pierwszym zdjęciu trwa to trochę dłużej.** Model do wyszukiwania przestrzelin pobiera się raz, około 1,6 MB: sam, krótko po otwarciu Shotbooka, albo przy pierwszym zdjęciu. Potem zdjęcia działają też bez połączenia.',
  ],
}
