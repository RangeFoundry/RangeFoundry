import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Prędkości z Twojego chronografu są w grupie, ze średnią i odchyleniem standardowym.',
  steps: [
    {
      text: 'Otwórz swoją grupę. Jeśli jeszcze żadnej nie masz, stuknij {sessions.withoutPhoto}, a potem {session.addGroup}. W telefonie z treningami pierwszy przycisk jest w menu ⋮.',
    },
    {
      text: 'Przewiń w dół, stuknij {velocities.title}, a potem {import.action}.',
    },
    {
      text: 'Stuknij {import.open} i wybierz plik z chronografu. Albo skopiuj kolumnę lub wiersz z prędkościami i wklej pod {import.paste}.',
      see: 'listę prędkości, wszystkie zaznaczone.',
    },
    {
      text: 'Jeśli przy {import.unit} nic nie jest wybrane, wybierz tę, którą pokazuje chronograf.',
    },
    {
      text: 'Porównaj średnią z chronografem. Usuń zaznaczenie przy wszystkim, co nie było Twoim strzałem.',
      see: 'tę samą średnią. Odchylenie standardowe może być trochę większe, bo niektóre urządzenia liczą je inaczej.',
    },
    {
      text: 'Stuknij {import.add 5}, ze swoją liczbą.',
      see: 'listę w swojej grupie i wartości w części {group.statistics}.',
    },
  ],
  trouble: [
    '**Arkusza kalkulacyjnego ani pliku FIT** aplikacja nie odczyta. Zapisz go jako CSV albo skopiuj kolumnę.',
    '**Aplikacja pyta, co oznacza przecinek:** wybierz odpowiedź zgodną z ekranem chronografu.',
    '**Brak pliku:** wpisz prędkości w pole pod {velocities.title}, oddzielone spacją.',
  ],
}
