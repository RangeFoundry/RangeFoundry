import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Twoje treningi są w pliku i możesz je zabrać na inne urządzenie.',
  steps: [
    {
      text: 'Twoje treningi są w tej przeglądarce, na tym urządzeniu. Nie ma konta, więc nikt inny nie ma kopii.',
    },
    {
      text: 'Otwórz {nav.sessions} i stuknij {file.save}. W telefonie jest to w menu ⋮ obok tytułu. Rób to po każdym dniu na strzelnicy.',
      see: 'plik o nazwie, która kończy się na .shotbook.json.',
    },
    {
      text: 'Na innym urządzeniu otwórz Shotbook, stuknij {file.open} i wybierz ten plik. W telefonie, w którym są już treningi, to też jest w menu ⋮. **Plik z kilkoma treningami zastępuje te na urządzeniu,** więc najpierw je zapisz.',
    },
    {
      text: 'Dla jednego treningu stuknij ⋮ obok niego, a potem {session.saveFile}. Na komputerze to strzałka ↓ obok niego. {file.open} dodaje plik z jednym treningiem do tych na drugim urządzeniu.',
    },
    {
      text: 'Na iPhonie lub iPadzie umieść Shotbook na ekranie początkowym: w Safari stuknij „Udostępnij”, a potem „Do ekranu początkowego”. **Safari może usunąć Twoje treningi, jeśli nie zajrzysz przez tydzień.** W aplikacji na ekranie początkowym tego nie robi. Na początku jest ona pusta, więc otwórz w niej swój plik.',
    },
  ],
  more: {
    title: 'Warto wiedzieć',
    points: [
      '**Bez połączenia:** po pierwszej wizycie Shotbook otwiera się bez połączenia. Wyszukiwanie przestrzelin na zdjęciach pobiera się raz: samo, krótko po otwarciu aplikacji, albo przy pierwszym zdjęciu.',
      '**Aby pokazać komuś wynik,** otwórz grupę, stuknij ⋮ u góry, a potem {result.picture}.',
      '**Zdjęć nie ma w pliku.** Zostają na urządzeniu, którym je zrobiono.',
      '**Starszy Shotbook** zastępuje wszystkie swoje treningi, nawet plikiem z jednym treningiem. Najpierw go zaktualizuj.',
    ],
  },
  trouble: [
    '**Na górze jest** {save.notSaved}**:** stuknij {save.toFile}, zanim zamkniesz stronę.',
    '**Okno prywatne albo przeglądarka, która blokuje dane witryn,** niczego nie zachowuje. Zapisz plik, zanim je zamkniesz.',
    '**Czyścisz dane przeglądarki:** to usuwa też Twoje treningi. Najpierw zapisz plik.',
  ],
}
