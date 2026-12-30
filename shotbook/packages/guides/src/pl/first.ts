import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Zrób zdjęcie papierowej tarczy, sprawdź znaki i już znasz wielkość swojej grupy.',
  steps: [
    {
      text: 'Otwórz {nav.sessions} i stuknij {camera.take}.',
      note: 'Masz już zdjęcie albo siedzisz przy komputerze? Stuknij {photo.choose}. Za pierwszym razem Shotbook wyjaśni, po co mu aparat: stuknij {continue}, a potem zezwól na dostęp. Nie masz pod ręką tarczy? Na pustym pierwszym ekranie stuknij {example.try}.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Zmieść całą tarczę w obrysie, a potem stuknij okrągły przycisk.',
      note: 'Trzymaj telefon prosto przed tarczą. Na zdjęciu zrobionym z boku wymiary mogą wyjść błędne.',
      see: 'swoje zdjęcie ze znakiem na każdej przestrzelinie, którą znalazł Shotbook.',
      pictures: [
        { name: 'camera', caption: '**✓** cała tarcza, na wprost' },
        { name: 'cut', caption: '**✗** ucięta' },
        { name: 'angle', caption: '**✗** pod kątem' },
      ],
    },
    {
      text: 'Pod zdjęciem wskaż, na których obrazkach jest przestrzelina.',
      note: 'Tych znaków Shotbook nie jest pewien, więc jeszcze się nie liczą. Przy jednym obrazku stuknij {photo.isHole} lub {photo.noneHoles 1}. Gdy jest ich kilka, stuknij najpierw każdy, na którym nie ma przestrzeliny, a potem przycisk z odpowiedzią. Znaki poza pierścieniami są już przekreślone: stuknij je tylko wtedy, gdy jest tam przestrzelina. Nie ma obrazków? Wtedy nie ma czego sprawdzać.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Stuknij każdą przestrzelinę, która nie ma znaku.',
      note: 'Shotbook zaznacza przestrzeliny, ale niektóre pomija. Połóż więc papier obok, przejrzyj swoje strzały jeden po drugim i dodaj te, których brakuje.',
      see: 'tyle znaków, ile było strzałów.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Pod zdjęciem sprawdź, która tarcza jest wybrana.',
      note: 'To nie ta, do której strzelasz? Stuknij {photo.changeValues}, a potem swoją. Zależy od tego wielkość grupy.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Stuknij {photo.addShots 5}.',
      note: 'Na przycisku zobaczysz swoją liczbę strzałów. Nad nim widać punkty i wielkość grupy. Odległość i nabój możesz podać później. Zapis potwierdza tarczę i inne wartości, które tam widać. Coś się nie zgadza? Stuknij {photo.changeValues}.',
      see: 'swoją grupę z wartością lub numerem na każdym strzale.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Odczytaj na górze {stat.extremeSpread}.',
      note: 'To wielkość Twojej grupy: odległość między dwoma najbardziej oddalonymi od siebie strzałami, od środka do środka.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Warto wiedzieć',
    points: [
      '**Na komputerze** możesz też przeciągnąć zdjęcie na stronę.',
      '**Kilka zdjęć?** Wybierz je razem. Każde stanie się osobną grupą w treningu z dnia, w którym je zrobiono. To, co dotyczy wszystkich, podajesz raz. Małe obrazki u góry prowadzą do każdego zdjęcia. Po ostatnim widzisz trening. W części {session.open} jest to, czego jeszcze nie potwierdzono: jedno stuknięcie ustawia to dla wszystkich tarcz. Brakuje tylko naboju, a punkty już są? Wtedy {score.chooseCartridge} jest przy punktach. Była już taka sama tarcza? Wtedy {session.useThese} przejmuje to, z czego strzelano ostatnio.',
    ],
  },
  trouble: [
    '**Jest znak, ale nie ma przestrzeliny.** Stuknij znak, a potem {photo.deleteMark}.',
    '**Nie znaleziono tarczy.** Stuknij {setup.face}, wybierz swoją i stuknij {scale.fitFace}.',
    '**Twoja tarcza nie pasuje albo nie ma jej na liście.** Użyj {scale.twoPoints}: stuknij oba końce odległości, którą znasz, na przykład krawędzi papieru, a potem swój punkt celowania. Wpisz odległość i stuknij {scale.use}.',
    '**Nie masz zdjęcia.** Stuknij {sessions.withoutPhoto}, a potem miejsce każdego strzału. Jeśli masz już treningi, w telefonie znajdziesz {sessions.withoutPhoto} w menu ⋮.',
  ],
}
