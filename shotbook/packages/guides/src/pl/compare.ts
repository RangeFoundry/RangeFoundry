import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Dowiesz się, czy jeden zestaw jest lepszy, czy może to być przypadek.',
  steps: [
    {
      text: 'Oddaj grupę strzałów z każdego zestawu.',
      note: 'Strzelaj z obu tego samego dnia i na zmianę: pięć z A, pięć z B i od nowa; jeśli powstanie kilka grup, każdy zestaw dostaje własny trening. Zachowaj tę samą odległość i liczbę strzałów. Oddaj co najmniej po 15, lepiej po 20, a po 35, jeśli mierzysz też prędkości. Przy mniejszej liczbie przypadek może ukryć różnicę.',
    },
    {
      text: 'W polu {session.notes} zapisz, co się zmieniło.',
      note: 'Wpisz to albo stuknij podpowiedź, na przykład {note.newScope}. Później nadal będzie wiadomo, skąd różnica. Notatkę znajdziesz w treningu i w każdej jego grupie.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Ustaw {setup.distance} w obu grupach.',
      note: 'Bez niej Shotbook nie może porównać ich wielkości.',
    },
    {
      text: 'Otwórz {nav.stats}, stuknij {compare.this}, potem {compare.add} i zaznacz obie grupy.',
      note: 'Starsza będzie A. Stuknij potem {compare.this} pod listą. Shotbook proponuje też pary: stuknij jedną, a od razu ją porównasz.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Przeczytaj zdanie z odpowiedzią.',
      note: 'Wymienia wartości, które się różnią. Albo mówi, że nie widać różnicy lub że strzałów jest za mało, żeby to ocenić. Jeśli wiersz poniżej wskazuje jeden odległy strzał, najpierw przyjrzyj się jemu. Na rysunku jest w kółku.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Poszukaj w tabeli podświetlonych wartości.',
      note: '**Podświetlenie oznacza, że różnica jest większa, niż zwykle powoduje przypadek.** Shotbook sprawdza trzy wartości: {stat.cep}, {stat.velocitySd} i {stat.velocityMean}. Pozostałe nigdy nie są podświetlone.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: 'Ile strzałów potrzeba?',
    pictures: [{ name: 'tries', caption: 'W ilu z 10 prób Shotbook pokazuje, że jeden zestaw ma większy rozrzut.' }],
    points: [
      '**Przypadek znaczy dużo.** Oddaj dwa razy po 5 strzałów z tego samego karabinu. W mniej więcej połowie prób jedna grupa jest co najmniej 1,3 raza większa od drugiej.',
      '**Jeden zestaw ma dwa razy większy rozrzut?** Przy 5 strzałach z każdego zestawu Shotbook pokazuje to w około 3 z 10 prób, przy 10 w 7, a przy 20 prawie zawsze.',
      '**Półtora raza większy?** Przy 5 strzałach z każdego w około 1 z 10 prób, przy 10 w 3, przy 20 w ponad połowie. Jeśli mierzysz też prędkości, potrzeba trochę więcej strzałów.',
    ],
  },
  trouble: [
    '**Strzałów jest za mało, żeby to ocenić.** Oddaj więcej strzałów z obu. Kilka grup liczy się razem, gdy każdy zestaw ma własny trening: nad listą wybierz {nav.sessions}.',
    '**Wielkość nie jest porównywana.** W jednej z grup brakuje odległości albo jest ona tylko propozycją. Ustaw ją lub potwierdź w tej grupie. Nad tabelą Shotbook mówi, która to grupa.',
    '**Nic nie jest podświetlone.** Mała różnica może mimo to istnieć. Więcej strzałów może ją pokazać.',
  ],
}
