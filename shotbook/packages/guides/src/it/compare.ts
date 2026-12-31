import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Scopri se un’impostazione è migliore o se può essere solo un caso.',
  steps: [
    {
      text: 'Spara una rosata con ogni impostazione.',
      note: 'Spara con entrambe lo stesso giorno e alternando: cinque con A, cinque con B, e poi da capo; se ne escono più rosate, ogni impostazione ha la propria sessione. Tieni la stessa distanza e lo stesso numero di colpi. Sparane almeno 15 con ciascuna, meglio 20, e 35 se misuri anche le velocità. Con meno colpi, il caso può nascondere la differenza.',
    },
    {
      text: 'Sotto {session.notes}, scrivi che cosa hai cambiato.',
      note: 'Scrivilo tu o tocca un suggerimento, per esempio {note.newScope}. Così più tardi saprai ancora da che cosa dipende la differenza. Trovi la nota nella sessione e in ognuna delle sue rosate.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Imposta la {setup.distance} in entrambe le rosate.',
      note: 'Senza, Shotbook non può confrontare le loro dimensioni.',
    },
    {
      text: 'Apri {nav.stats}, tocca {compare.this}, poi {compare.add} e spunta entrambe le rosate.',
      note: 'La più vecchia diventa A. Tocca poi {compare.this} sotto l’elenco. Shotbook propone anche delle coppie: toccane una per confrontarla subito.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Leggi la frase con la risposta.',
      note: 'Indica i valori che differiscono. Oppure dice che non si vede alcuna differenza, o che i colpi sono troppo pochi per dirlo. Se una riga sotto indica un solo colpo molto lontano, guardalo per primo. Nell’immagine ha un cerchio intorno.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Cerca nella tabella i valori in colore.',
      note: '**In colore significa che la differenza è più grande di quella che di solito produce il caso.** Shotbook verifica {stat.cep}, {stat.velocitySd} e {stat.velocityMean}. Gli altri non sono mai in colore.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: 'Quanti colpi servono?',
    pictures: [
      { name: 'tries', caption: 'In quanti tentativi su 10 Shotbook mostra che un’impostazione disperde di più.' },
    ],
    points: [
      '**Il caso pesa molto.** Spara due volte 5 colpi con la stessa carabina. In circa metà dei tentativi una rosata è grande almeno 1,3 volte l’altra.',
      '**Un’impostazione disperde il doppio?** Con 5 colpi ciascuna, Shotbook lo mostra in circa 3 tentativi su 10, con 10 in 7, con 20 quasi sempre.',
      '**Una volta e mezza tanto?** Con 5 colpi ciascuna in circa 1 tentativo su 10, con 10 in 3, con 20 in più della metà. Se ci sono anche le velocità, serve qualche colpo in più.',
    ],
  },
  trouble: [
    '**I colpi sono troppo pochi per dirlo.** Spara ancora con entrambe. Più rosate contano insieme se ogni impostazione ha la propria sessione: scegli {nav.sessions} sopra l’elenco.',
    '**Una dimensione non viene confrontata.** La distanza di una rosata manca o è solo suggerita. Impostala o confermala in quella rosata. Sopra la tabella Shotbook dice quale.',
    '**Nessun valore è in colore.** Una piccola differenza può esserci lo stesso. Con più colpi può emergere.',
  ],
}
