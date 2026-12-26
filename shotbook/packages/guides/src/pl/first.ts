import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Jedno zdjęcie papierowej tarczy daje Ci wielkość grupy.',
  steps: [
    {
      text: 'Otwórz {nav.sessions} i stuknij {camera.take} lub {photo.choose}. Za pierwszym razem aplikacja objaśnia aparat: stuknij {continue}, a potem zezwól na dostęp. Na komputerze wybierz plik ze zdjęciem albo upuść go na stronie. Jeśli wybierzesz kilka zdjęć, każde stanie się osobną grupą w treningu z dnia, w którym je zrobiono.',
    },
    {
      text: 'Trzymaj telefon prosto przed tarczą. Zmieść całą tarczę w obrysie i stuknij okrągły przycisk.',
      see: 'swoje zdjęcie z kółkiem wokół każdej przestrzeliny, którą znalazła aplikacja.',
    },
    {
      text: 'Porównaj zdjęcie z papierem. **Wyszukiwanie pomija przestrzeliny.** Stuknij każdą przestrzelinę bez kółka. Przerywane kółko ze znakiem zapytania jeszcze się nie liczy: stuknij je, a potem {photo.isHole} lub {photo.deleteMark}.',
      see: 'tyle znaków, ile było strzałów.',
    },
    {
      text: 'Sprawdź, co widać przy {setup.face}. Jeśli to nie jest Twoja tarcza, stuknij tam i wybierz swoją. Zależy od tego wielkość grupy.',
    },
    {
      text: 'Stuknij {photo.addShots 5}, ze swoją liczbą. Jeśli aplikacja zapyta o tarczę lub skalę, sprawdź je i potwierdź.',
      see: 'swoją grupę z numerem przy każdym strzale.',
    },
    {
      text: 'Odczytaj na górze {stat.extremeSpread}. To wielkość Twojej grupy: odległość między dwoma najdalszymi strzałami, od środka do środka.',
    },
  ],
  trouble: [
    '**Kółko tam, gdzie nie ma przestrzeliny:** wybierz {delete}, a potem stuknij kółko.',
    '**Nie znaleziono tarczy:** stuknij {setup.face}, wybierz swoją i stuknij {scale.fitFace}. Albo użyj {scale.twoPoints}: stuknij oba końce odległości, którą znasz, na przykład krawędzi papieru, a potem punkt celowania. Wpisz odległość i stuknij {scale.use}.',
    '**Bez zdjęcia:** stuknij {sessions.withoutPhoto} i {session.addGroup}, a potem miejsce każdego strzału. W telefonie z treningami pierwszy przycisk jest w menu ⋮.',
  ],
}
