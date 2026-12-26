import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Dowiesz się, czy jeden zestaw jest lepszy, czy może to być przypadek.',
  steps: [
    {
      text: 'Oddaj grupę każdym zestawem, z tej samej odległości i z taką samą liczbą strzałów. Oddaj co najmniej po 15, lepiej po 20, a po 35, jeśli mierzysz też prędkości.',
    },
    {
      text: 'W treningu albo grupie, w polu {session.notes}, wpisz, co zmieniono, albo dotknij notatki, na przykład {note.newScope}. Później nadal będzie wiadomo, skąd różnica.',
    },
    {
      text: 'Ustaw na górze obu grup wartość {setup.distance}. Bez niej aplikacja nie może porównać wielkości.',
    },
    {
      text: 'Otwórz {nav.compare}, stuknij {compare.add} i zaznacz obie grupy. Pierwsza będzie A. W telefonie stuknij {nav.compare} pod listą. Aplikacja proponuje też pary: stuknij jedną, a od razu ją porównasz.',
      see: 'zdanie z odpowiedzią, a pod nim tabelę.',
    },
    {
      text: 'Przeczytaj zdanie. Wymienia wartości, które się różnią, albo mówi, że nie widać różnicy lub że strzałów jest za mało, żeby to ocenić. Jeśli wiersz poniżej wskazuje jeden odległy strzał, najpierw przyjrzyj się jemu. Na rysunku jest w kółku.',
    },
    {
      text: 'Poszukaj w tabeli wartości na kolorowym tle. **Takie tło oznacza, że różnica jest większa, niż zwykle byłaby przez przypadek.** Aplikacja sprawdza {stat.cep}, {stat.velocitySd} i {stat.velocityMean}. Pozostałe nigdy nie mają tła.',
    },
  ],
  more: {
    title: 'Ile strzałów potrzeba?',
    points: [
      '**Przypadek znaczy dużo.** Oddaj dwa razy po 5 strzałów z tego samego karabinu. W mniej więcej połowie prób jedna grupa jest co najmniej 1,3 raza większa od drugiej.',
      '**Jeden zestaw ma dwa razy większy rozrzut:** przy 5 strzałach z każdego aplikacja pokazuje to w około 3 z 10 prób, przy 10 w 7, a przy 20 prawie zawsze.',
      '**Półtora raza większy:** przy 5 strzałach z każdego w około 1 z 10 prób, przy 10 w 3, przy 20 w ponad połowie. Z prędkościami potrzeba ich trochę więcej.',
    ],
  },
  trouble: [
    '**Za mało strzałów:** strzelaj dalej z obu. Kilka grup liczy się razem, gdy każdy zestaw ma własny trening: nad listą wybierz {nav.sessions}.',
    '**Wielkość nie jest porównywana:** w jednej z grup brakuje odległości albo jest ona tylko propozycją. Ustaw ją lub potwierdź na górze tej grupy. Nad tabelą aplikacja mówi, która to grupa.',
    '**Nic nie ma kolorowego tła:** mała różnica może mimo to istnieć. Więcej strzałów może ją pokazać.',
  ],
}
