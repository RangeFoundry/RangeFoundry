import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Prędkości z Twojego chronografu są w grupie, ze średnią i odchyleniem standardowym.',
  steps: [
    {
      text: 'Otwórz swoją grupę.',
      note: 'Nie masz jeszcze żadnej? Stuknij {sessions.withoutPhoto}, a potem {session.addGroup}. Jeśli masz już treningi, w telefonie znajdziesz {sessions.withoutPhoto} w menu ⋮.',
    },
    {
      text: 'Przewiń w dół, stuknij {velocities.title}, a potem {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Stuknij {import.open} i wybierz plik z chronografu.',
      note: 'Albo skopiuj kolumnę lub wiersz z prędkościami i wklej pod {import.paste}.',
      see: 'listę prędkości, na której wszystkie są zaznaczone.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Sprawdź, co widać przy {import.unit}.',
      note: 'Jeśli żadna nie jest wybrana, wybierz tę, którą pokazuje Twój chronograf.',
    },
    {
      text: 'Usuń zaznaczenie przy wszystkim, co nie było Twoim strzałem.',
      note: 'Potem porównaj średnią z chronografem, żeby mieć pewność, że wszystkie prędkości przeniosły się poprawnie.',
      see: 'tę samą średnią. Odchylenie standardowe może być trochę większe, bo niektóre urządzenia liczą je inaczej.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Stuknij {import.add 5}.',
      note: 'Na przycisku zobaczysz swoją liczbę prędkości.',
      see: 'listę w swojej grupie i wartości w części {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**Masz arkusz kalkulacyjny albo plik FIT.** Takich plików Shotbook nie odczyta. Zapisz plik jako CSV albo skopiuj kolumnę.',
    '**Shotbook pyta, co oznacza przecinek.** Wybierz odpowiedź zgodną z ekranem chronografu.',
    '**Nie masz żadnego pliku.** Wpisz prędkości w pole pod {velocities.title}, oddzielone spacją.',
  ],
}
