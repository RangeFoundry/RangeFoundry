import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Wiesz, na którą wartość patrzeć i jak bardzo możesz jej ufać.',
  steps: [
    {
      text: 'Otwórz grupę ze strzałami, przewiń w dół i stuknij {group.statistics}.',
    },
    {
      text: '**Żeby podać innym wielkość grupy,** odczytaj {stat.extremeSpread}: odległość między dwoma najdalszymi strzałami. Pozostałe strzały nie mają na nią wpływu.',
      pictures: [{ name: 'spread', caption: 'Liczą się dwa strzały.' }],
    },
    {
      text: '**Żeby ocenić zestaw,** odczytaj {stat.meanRadius}: jak daleko od środka grupy są średnio Twoje strzały.',
      pictures: [{ name: 'radius', caption: 'Liczy się każdy strzał.' }],
    },
    {
      text: '{stat.cep} jest podobne: mniej więcej połowa strzałów trafia nie dalej od środka niż ta odległość. Aplikacja porównuje według niego grupy.',
    },
    {
      text: '**Aby zobaczyć wartość na tarczy,** stuknij ją w części {group.statistics}. Na telefonie najpierw stuknij {overlay.title}.',
    },
    {
      text: '**Przy prędkościach** odczytaj {stat.velocitySd}: jak bardzo różnią się od swojej średniej. Mniej znaczy równiej. {stat.velocityEs} to największa minus najmniejsza.',
    },
  ],
  more: {
    title: 'Jak bardzo im ufać',
    points: [
      '**Liczba strzałów ma znaczenie.** Z tym samym karabinem grupy z 10 strzałów wychodzą o mniej więcej jedną czwartą większe niż z 5. Zawsze podawaj, ile było strzałów.',
      '**Mało strzałów, przybliżone wartości.** Odchylenie standardowe 10 z 5 strzałów może oznaczać wszystko od 6 do 29. Z 20 strzałów to od 8 do 15. Aplikacja pokazuje ten zakres pod odchyleniem.',
    ],
  },
  trouble: [
    '**Brak kątów:** ustaw na górze grupy wartość {setup.distance} albo potwierdź propozycję.',
    '**Strzał, który ma się nie liczyć:** zaznacz przy nim {shots.flyer}. Rób to tylko wtedy, gdy wiesz, co poszło źle.',
  ],
}
