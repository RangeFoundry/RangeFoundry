import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook sumuje Twoje punkty według zasad Twojej konkurencji. To nie jest oficjalny wynik.',
  steps: [
    {
      text: 'Otwórz grupę ze strzałami. Na górze stuknij pole {setup.cartridge}, {setup.face} i {setup.distance}.',
    },
    {
      text: 'Stuknij {setup.discipline}, znajdź swoją i wybierz ją.',
      see: 'odległość i tarczę tej konkurencji.',
    },
    {
      text: 'Jeśli tak było, stuknij {setup.useBoth}. Jeśli nie, wybierz {setup.face} i {setup.distance} samodzielnie. Wybierz też swój {setup.cartridge}.',
    },
    {
      text: 'W telefonie stuknij {done}. Przewiń w dół, stuknij {group.statistics} i odczytaj {stat.score}.',
      see: 'sumę i sposób liczenia. Lista {shots.title} podaje punkty każdego strzału.',
    },
  ],
  more: {
    title: 'Jak liczy się przestrzelina',
    pictures: [
      { name: 'touch', caption: '**Dotknięcie,** zwykle: najlepszy pierścień, którego dotyka przestrzelina. Tu 10.' },
      { name: 'centre', caption: '**Środek:** pierścień, w którym leży środek przestrzeliny. Tu 9.' },
      { name: 'outward', caption: '**Na zewnątrz:** najlepszy pierścień wokół całej przestrzeliny. Tu 8.' },
    ],
    points: [
      '**Zasady** to te, które Twoja konkurencja ma dla tej tarczy. Bez wybranej konkurencji obowiązuje ta o najbliższej odległości.',
      '**Rozmiar przestrzeliny** to kalibromierz konkurencji, jeśli ją wybierzesz, a w innym razie średnica pocisku Twojego naboju. Gdy jedno nie jest znane, aplikacja bierze drugie.',
      '**Kilka czarnych pól:** każde ma własny środek i pierścienie. Strzały na polu próbnym i strzały wykluczone nie liczą się ani do wyniku, ani do grupy.',
      '**Pełne punkty czy dziesiętne:** liczy się tak jak w Twojej konkurencji, najczęściej w pełnych punktach. Jeśli liczą się pełne punkty, a tarcza pozwala na wartości dziesiętne, suma z dziesiętnymi jest podana obok małym drukiem. Jeśli Twoja konkurencja liczy wartości dziesiętne, podana jest tylko ta suma. Wewnętrzna dziesiątka nie dodaje punktów.',
    ],
  },
  trouble: [
    '**Twojej tarczy nie ma na liście:** stuknij {setup.face}, potem {face.add}. Wpisz średnicę dziesiątki, odstęp i czarne pole. Aplikacja zachowa ją na tym urządzeniu i doda do zapisywanych plików.',
    '**Brak punktów:** wybierz tarczę albo potwierdź sugerowaną. Niektóre tarcze wymagają też pola {setup.distance} lub {setup.discipline}, ustawionego lub potwierdzonego. Same prędkości nie dają punktów.',
    '**Nieznany rozmiar przestrzeliny:** wybierz swój śrut albo nabój ze średnicą pocisku.',
  ],
}
