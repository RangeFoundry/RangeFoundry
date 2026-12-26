import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Twoje treningi są w pliku i możesz je zabrać na inne urządzenie.',
  steps: [
    {
      text: 'Otwórz {nav.sessions} i stuknij {file.save}. Rób to po każdym dniu na strzelnicy.',
      note: 'Twoje treningi są tylko w tej przeglądarce, na tym urządzeniu. Nie ma konta, więc nikt inny nie ma kopii. W telefonie {file.save} jest w menu ⋮ obok tytułu.',
      see: 'plik o nazwie, która kończy się na .shotbook.json.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'Na innym urządzeniu otwórz Shotbook, stuknij {file.open} i wybierz ten plik.',
      note: '**Plik z kilkoma treningami zastępuje te na urządzeniu,** więc najpierw je zapisz. Jeśli masz już treningi, w telefonie także {file.open} znajdziesz w menu ⋮.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'Żeby zapisać tylko jeden trening, stuknij ⋮ obok niego, a potem {session.saveFile}.',
      note: 'Na komputerze to strzałka ↓ obok niego. {file.open} dodaje plik z jednym treningiem do tych na drugim urządzeniu.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'Na iPhonie lub iPadzie umieść Shotbook na ekranie głównym.',
      note: '**Safari może usunąć Twoje treningi, jeśli nie zajrzysz przez tydzień.** Z Shotbookiem na ekranie głównym tego nie robi. Otwórz Shotbook w Safari, stuknij {install.action} u góry (telefon ze strzałką) lub w sekcji {nav.settings} i wykonaj kolejne kroki. Na ekranie głównym Shotbook jest na początku pusty, więc otwórz w nim swój plik.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Warto wiedzieć',
    points: [
      '**Brak połączenia?** Po pierwszej wizycie Shotbook otwiera się też bez niego. Model do wyszukiwania przestrzelin na zdjęciach pobiera się raz: sam, krótko po otwarciu Shotbooka, albo przy pierwszym zdjęciu.',
      '**Żeby pokazać komuś wynik,** otwórz grupę, stuknij ⋮ u góry, a potem {result.picture}.',
      '**Na papierze albo jako PDF:** otwórz trening, grupę, porównanie albo wyniki konkurencji i stuknij {print}. Przy treningu i grupie może to być w menu ⋮. W oknie drukowania można też zapisać PDF. Shotbook na ekranie początkowym iPhone’a lub iPada nie może drukować. Zapisz tam plik, otwórz go w Safari albo na komputerze i wydrukuj stamtąd.',
      '**Zdjęć nie ma w pliku.** Zostają na urządzeniu, którym je zrobiono.',
      '**Starsza wersja Shotbooka** zastępuje wszystkie swoje treningi, nawet plikiem z jednym treningiem. Najpierw ją zaktualizuj.',
    ],
  },
  trouble: [
    '{save.notSaved} **widać na górze.** Stuknij {save.toFile}, zanim zamkniesz stronę.',
    '**Używasz okna prywatnego albo przeglądarki, która blokuje dane witryn.** Nic tam nie zostaje. Zapisz plik, zanim je zamkniesz.',
    '**Chcesz wyczyścić dane przeglądarki.** To usuwa też Twoje treningi. Najpierw zapisz plik.',
  ],
}
