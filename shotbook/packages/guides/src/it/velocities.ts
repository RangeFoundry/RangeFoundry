import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Le velocità del tuo cronografo sono nella tua rosata, con media e deviazione standard.',
  steps: [
    {
      text: 'Apri la tua rosata.',
      note: 'Non ne hai ancora una? Tocca {sessions.withoutPhoto}, poi {session.addGroup}. Sul telefono, se hai già delle sessioni, trovi {sessions.withoutPhoto} nel menu ⋮.',
    },
    {
      text: 'Scorri in basso, tocca {velocities.title} e poi {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Tocca {import.open} e scegli il file del tuo cronografo.',
      note: 'Oppure copia la colonna o la riga con le velocità e incollala sotto {import.paste}.',
      see: 'un elenco delle velocità, ognuna con la spunta.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Controlla l’{import.unit}.',
      note: 'Se non ne è scelta nessuna, scegli quella che mostra il tuo cronografo.',
    },
    {
      text: 'Togli la spunta a tutto ciò che non era un tuo colpo.',
      note: 'Poi confronta la media con quella del tuo cronografo: così sai che tutte le velocità sono state importate bene.',
      see: 'la stessa media. La deviazione standard può essere un po’ più grande, perché alcuni apparecchi la calcolano in un altro modo.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Tocca {import.add 5}.',
      note: 'Sul tuo pulsante vedi il numero delle tue velocità.',
      see: 'l’elenco nella tua rosata e i valori sotto {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**Hai un foglio di calcolo o un file FIT.** Shotbook non può leggerli. Salva il file come CSV, o copia la colonna.',
    '**Shotbook chiede che cosa significa una virgola.** Scegli la risposta che corrisponde al display del tuo cronografo.',
    '**Non hai nessun file.** Scrivi le velocità nel campo sotto {velocities.title}, separate da uno spazio.',
  ],
}
