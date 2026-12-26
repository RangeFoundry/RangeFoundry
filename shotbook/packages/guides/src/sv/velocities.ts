import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Hastigheterna från din kronograf finns i din träffbild, med medelvärde och standardavvikelse.',
  steps: [
    {
      text: 'Öppna din träffbild.',
      note: 'Har du ingen än? Tryck på {sessions.withoutPhoto} och sedan på {session.addGroup}. Har du redan pass på telefonen finns {sessions.withoutPhoto} i menyn ⋮.',
    },
    {
      text: 'Rulla ner, tryck på {velocities.title} och sedan på {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Tryck på {import.open} och välj filen från din kronograf.',
      note: 'Eller kopiera kolumnen eller raden med hastigheterna och klistra in den under {import.paste}.',
      see: 'en lista med hastigheterna, alla förbockade.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Kontrollera vad som står vid {import.unit}.',
      note: 'Om ingen är vald, välj den som din kronograf visar.',
    },
    {
      text: 'Ta bort bocken för allt som inte var ditt skott.',
      note: 'Jämför sedan medelvärdet med din kronograf. Då vet du att alla hastigheter har importerats rätt.',
      see: 'samma medelvärde. Standardavvikelsen kan vara lite större, eftersom vissa apparater räknar ut den på ett annat sätt.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Tryck på {import.add 5}.',
      note: 'På din knapp står ditt eget antal.',
      see: 'listan i din träffbild och värdena under {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**Du har ett kalkylblad eller en FIT-fil.** Sådana filer kan Shotbook inte läsa. Spara filen som CSV, eller kopiera kolumnen.',
    '**Shotbook frågar vad ett komma betyder.** Välj svaret som stämmer med kronografens skärm.',
    '**Du har ingen fil alls.** Skriv hastigheterna i fältet under {velocities.title}, med mellanslag emellan.',
  ],
}
