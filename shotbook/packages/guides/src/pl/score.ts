import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook sumuje Twoje punkty według zasad Twojej konkurencji. To nie jest oficjalny wynik.',
  steps: [
    {
      text: 'Otwórz grupę ze strzałami i stuknij {setup.statistics}, pod tarczą.',
      note: 'Na szerokim ekranie pole {setup.statistics} jest po prawej stronie tarczy.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Stuknij {setup.discipline}, znajdź swoją i wybierz ją.',
      note: 'Nie ma twojej? Utwórz ją: {nav.library}, {library.disciplines}.',
      see: 'odległość i tarczę tej konkurencji.',
    },
    {
      text: 'Zgadza się? Stuknij {setup.useBoth}.',
      note: 'Jeśli nie, ustaw samodzielnie pola {setup.face} i {setup.distance}. Wybierz też swój {setup.cartridge}. Jeśli chcesz, podaj swoją broń w polu {setup.weapon}: Shotbook zapamięta ją w sekcji {nav.library}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Przewiń w dół, stuknij {group.statistics} i odczytaj {stat.score}.',
      note: 'W telefonie najpierw stuknij {done}.',
      see: 'sumę i sposób liczenia. Lista pod {shots.title} podaje punkty każdego strzału.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'Jak liczy się przestrzelina',
    pictures: [
      {
        name: 'touch',
        caption:
          '**Dotknięcie,** w większości konkurencji: najwyżej punktowany pierścień, którego dotyka przestrzelina. Tu 10.',
      },
      { name: 'centre', caption: '**Środek:** pierścień, w którym leży środek przestrzeliny. Tu 9.' },
      {
        name: 'outward',
        caption: '**Cała przestrzelina:** najwyżej punktowany pierścień, który obejmuje ją w całości. Tu 8.',
      },
    ],
    points: [
      '**Które zasady?** Zasady Twojej konkurencji dla tej tarczy. Bez wybranej konkurencji obowiązują zasady tej, której odległość jest najbliższa Twojej, a bez odległości typowe zasady tarczy.',
      '**Jak duża jest przestrzelina?** Taka jak kalibromierz konkurencji, jeśli ją wybierzesz, a w innym razie taka jak średnica pocisku Twojego naboju. Gdy jedno nie jest znane, Shotbook bierze drugie. Gdy nie są znane oba, bierze rozmiar, który wyraźnie widać na zdjęciu, a w innym razie najmniejszy typowy, i mówi o tym, jeśli inny rozmiar dałby inne punkty.',
      '**Kilka czarnych pól?** Każde ma własny środek i pierścienie. Strzały na polu próbnym i strzały wykluczone nie liczą się ani do wyniku, ani do grupy.',
      '**Strzał nie trafił w tarczę?** Na liście {shots.title}, pod strzałami, stuknij **+** przy {shots.missed}. Należy wtedy do Twoich strzałów i daje 0 punktów.',
      '**Pełne punkty czy dziesiętne?** Liczy się tak jak w Twojej konkurencji, najczęściej w pełnych punktach. Jeśli tarcza pozwala też na wartości dziesiętne, ich suma jest podana obok małym drukiem. Jeśli Twoja konkurencja liczy wartości dziesiętne, widzisz tylko tę sumę. Wewnętrzna dziesiątka nie dodaje punktów.',
      '**Wynik całego treningu?** Ustaw pole {setup.discipline} raz, na górze treningu: dotyczy wszystkich jego tarcz. Tam widać sumę i najwyższy możliwy wynik, każdą część oraz ile strzałów brakuje lub jest za dużo. Dopóki jakieś tarcze czekają na potwierdzenie, widzisz wynik częściowy i liczbę tarcz, z których pochodzi. W konkurencji łączonej (Kombi) część precyzyjna ma też własny wynik.',
      '**Wiele treningów bez konkurencji?** Od dwóch widać to u góry na stronie {nav.stats}. Dotknij tam {later.add}: jedna odpowiedź dotyczy wszystkich treningów na tej samej tarczy i odległości. Treningi, które do tego nie pasują, pozostają bez zmian i nic, co zostało podane, nie jest zastępowane. Zamknięty wiersz wraca po kolejnych pięciu takich treningach.',
    ],
  },
  trouble: [
    '**Shotbook pyta, czy zmierzyć strzały ponownie.** Wybrana jest inna tarcza niż wcześniej. Jeśli strzały zmierzono na zdjęciu według pierścieni poprzedniej, punkty są teraz błędne: stuknij {photo.again.action}. Jeśli zdjęcia nie ma na tym urządzeniu, zrób nowe.',
    '**Twojej tarczy nie ma na liście.** Stuknij {setup.face}, a potem {face.add}. Wpisz średnicę dziesiątki, o ile szerszy jest każdy pierścień, i średnicę czarnego pola. Shotbook zachowa ją na tym urządzeniu i doda do zapisywanych plików.',
    '**Nie ma punktów.** Wybierz tarczę albo potwierdź proponowaną. Przy niektórych tarczach trzeba też ustawić lub potwierdzić pole {setup.distance} lub {setup.discipline}. Same prędkości nie dają punktów.',
    '**Punkty opierają się na założeniu.** Shotbook nie wie, jak duże są Twoje przestrzeliny ani według jakich zasad strzelasz. Wybierz swój śrut albo nabój ze średnicą pocisku.',
  ],
}
