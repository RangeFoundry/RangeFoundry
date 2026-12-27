import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Wiesz, na którą wartość patrzeć i jak bardzo możesz jej ufać.',
  steps: [
    {
      text: 'Otwórz grupę ze strzałami, przewiń w dół i stuknij {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'Żeby podać innym wielkość grupy, odczytaj {stat.extremeSpread}.',
      note: 'To odległość między dwoma najbardziej oddalonymi od siebie strzałami. Pozostałe strzały nie mają na nią wpływu.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'Żeby ocenić zestaw, odczytaj {stat.meanRadius}.',
      note: 'Mówi, jak daleko od środka grupy są średnio Twoje strzały. Liczy się więc każdy strzał.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'Żeby porównać grupy, odczytaj {stat.cep}.',
      note: 'To podobna wartość: mniej więcej połowa Twoich strzałów trafia w tej odległości od środka lub bliżej. Shotbook też porównuje według niej grupy.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'Żeby zobaczyć wartość na tarczy, stuknij ją w części {group.statistics}.',
      note: 'W telefonie najpierw stuknij {overlay.title}.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'Odczytaj {stat.velocitySd}, żeby ocenić prędkości.',
      note: 'Mówi, jak bardzo prędkości różnią się od swojej średniej: im mniej, tym równiej. {stat.velocityEs} to największa prędkość minus najmniejsza.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'Na ile można im ufać',
    pictures: [{ name: 'ranges', caption: 'Co może oznaczać odchylenie standardowe 10.' }],
    points: [
      '**Mało strzałów daje przybliżone wartości.** Odchylenie standardowe 10 przy 5 strzałach może oznaczać wszystko od 6 do 29. Przy 20 strzałach to od 8 do 15. Shotbook pokazuje ten zakres pod odchyleniem.',
      '**Zawsze podawaj, ile było strzałów.** Z tym samym karabinem grupy z 10 strzałów wychodzą mniej więcej o jedną czwartą większe niż z 5.',
      '**W którą stronę przesunąć trafienia?** Od 5 strzałów jest to napisane pod {stat.offset}, jeśli podano {setup.distance} i punkt celowania, i zgadza się tylko wtedy, gdy zdjęcie nie jest obrócone. {sight.chance} znaczy: strzelaj więcej, zanim przestawisz przyrządy celownicze.',
    ],
  },
  trouble: [
    '**Nie widzisz kątów.** Ustaw {setup.distance} na górze grupy albo potwierdź propozycję.',
    '**Jeden strzał ma się nie liczyć.** Zaznacz przy nim {shots.flyer}. Rób to tylko wtedy, gdy wiesz, co poszło nie tak.',
  ],
}
