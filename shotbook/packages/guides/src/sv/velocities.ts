import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Hastigheterna från din kronograf finns i din träffbild, med medelvärde och standardavvikelse.',
  steps: [
    {
      text: 'Öppna din träffbild. Har du ingen än, tryck på {sessions.withoutPhoto} och sedan på {session.addGroup}. På en telefon med pass finns den första i menyn ⋮.',
    },
    {
      text: 'Rulla ner, tryck på {velocities.title} och sedan på {import.action}.',
    },
    {
      text: 'Tryck på {import.open} och välj filen från din kronograf. Eller kopiera kolumnen eller raden med hastigheterna och klistra in den under {import.paste}.',
      see: 'en lista med hastigheterna, alla förbockade.',
    },
    {
      text: 'Om inget är valt vid {import.unit}, välj den som din kronograf visar.',
    },
    {
      text: 'Jämför medelvärdet med din kronograf. Ta bort bocken för allt som inte var ditt skott.',
      see: 'samma medelvärde. Standardavvikelsen kan vara lite större, eftersom vissa apparater räknar ut den på ett annat sätt.',
    },
    {
      text: 'Tryck på {import.add 5}, med ditt eget antal.',
      see: 'listan i din träffbild och värdena under {group.statistics}.',
    },
  ],
  trouble: [
    '**Ett kalkylblad eller en FIT-fil** kan inte läsas. Spara det som CSV, eller kopiera kolumnen.',
    '**Appen frågar vad ett komma betyder:** välj svaret som stämmer med kronografens skärm.',
    '**Ingen fil alls:** skriv hastigheterna i fältet under {velocities.title}, med mellanslag emellan.',
  ],
}
