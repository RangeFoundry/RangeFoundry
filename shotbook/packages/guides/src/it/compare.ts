import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Scopri se un’impostazione è migliore o se può essere un caso.',
  steps: [
    {
      text: 'Spara una rosata con ogni impostazione, alla stessa distanza e con lo stesso numero di colpi. Sparane almeno 15 con ciascuna, meglio 20, e 35 se misuri anche le velocità.',
    },
    {
      text: 'Nella sessione o nella rosata, sotto {session.notes}, scrivi che cosa hai cambiato o tocca una nota, per esempio {note.newScope}. Così più tardi saprai ancora da che cosa dipende la differenza.',
    },
    {
      text: 'Imposta la {setup.distance} in alto in entrambe le rosate. Senza, l’app non può confrontare le dimensioni.',
    },
    {
      text: 'Apri {nav.compare}, tocca {compare.add} e spunta entrambe le rosate. La prima diventa A. Su un telefono tocca {nav.compare} sotto l’elenco. L’app propone anche delle coppie: toccane una per confrontarla subito.',
      see: 'una frase con la risposta e sotto una tabella.',
    },
    {
      text: 'Leggi la frase. Indica i valori che differiscono, oppure dice che non si vede alcuna differenza o che i colpi sono troppo pochi per dirlo. Se una riga sotto indica un solo colpo molto lontano, guardalo per primo. Nell’immagine ha un cerchio intorno.',
    },
    {
      text: 'Cerca nella tabella i valori con lo sfondo colorato. **Lo sfondo significa che la differenza è più grande di quanto sarebbe quasi sempre per caso.** L’app verifica {stat.cep}, {stat.velocitySd} e {stat.velocityMean}. Gli altri non hanno mai lo sfondo.',
    },
  ],
  more: {
    title: 'Quanti colpi servono?',
    points: [
      '**Il caso pesa molto.** Spara due volte 5 colpi con la stessa carabina. In circa metà dei tentativi una rosata è almeno 1,3 volte l’altra.',
      '**Un’impostazione disperde il doppio:** con 5 colpi ciascuna, l’app lo mostra in circa 3 tentativi su 10, con 10 in 7, con 20 quasi sempre.',
      '**Una volta e mezza:** con 5 colpi ciascuna in circa 1 tentativo su 10, con 10 in 3, con 20 in più della metà. Con le velocità ne servono un po’ di più.',
    ],
  },
  trouble: [
    '**Troppo pochi colpi:** spara ancora con entrambe. Più rosate contano insieme se ogni impostazione ha la propria sessione: scegli {nav.sessions} sopra l’elenco.',
    '**Una dimensione non viene confrontata:** la distanza di una rosata manca o è solo suggerita. Impostala o confermala in alto in quella rosata. Sopra la tabella l’app dice quale.',
    '**Nulla ha lo sfondo colorato:** una piccola differenza può esserci lo stesso. Con più colpi può emergere.',
  ],
}
