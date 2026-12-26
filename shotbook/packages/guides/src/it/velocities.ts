import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Le velocità del tuo cronografo sono nella tua rosata, con media e deviazione standard.',
  steps: [
    {
      text: 'Apri la tua rosata. Se non ne hai ancora una, tocca {sessions.withoutPhoto}, poi {session.addGroup}. Su un telefono con sessioni il primo è nel menu ⋮.',
    },
    {
      text: 'Scorri in basso, tocca {velocities.title} e poi {import.action}.',
    },
    {
      text: 'Tocca {import.open} e scegli il file del tuo cronografo. Oppure copia la colonna o la riga con le velocità e incollala sotto {import.paste}.',
      see: 'un elenco delle velocità, ognuna con la spunta.',
    },
    {
      text: 'Se alla voce {import.unit} non è scelto nulla, scegli quella che mostra il tuo cronografo.',
    },
    {
      text: 'Confronta la media con il tuo cronografo. Togli la spunta a tutto ciò che non era un tuo colpo.',
      see: 'la stessa media. La deviazione standard può essere un po’ più grande, perché alcuni apparecchi la calcolano in un altro modo.',
    },
    {
      text: 'Tocca {import.add 5}, con il tuo numero.',
      see: 'l’elenco nella tua rosata e i valori sotto {group.statistics}.',
    },
  ],
  trouble: [
    '**Un foglio di calcolo o un file FIT** non si può leggere. Salvalo come CSV, o copia la colonna.',
    '**L’app chiede che cosa significa una virgola:** scegli la risposta che corrisponde al display del tuo cronografo.',
    '**Nessun file:** scrivi le velocità nel campo sotto {velocities.title}, separate da uno spazio.',
  ],
}
