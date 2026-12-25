import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook somma i tuoi punti secondo le regole della tua disciplina. Non è un risultato ufficiale.',
  steps: [
    {
      text: 'Apri una rosata con dei colpi. In alto tocca il riquadro con {setup.cartridge}, {setup.face} e {setup.distance}.',
    },
    {
      text: 'Tocca {setup.discipline}, cerca la tua e sceglila.',
      see: 'la distanza e il bersaglio di questa disciplina.',
    },
    {
      text: 'Se hai sparato così, tocca {setup.useBoth}. Se no, scegli tu {setup.face} e {setup.distance}. Scegli anche la tua {setup.cartridge}.',
    },
    {
      text: 'Su un telefono tocca {done}. Scorri in basso, tocca {group.statistics} e leggi {stat.score}.',
      see: 'il totale e come è stato calcolato. Nell’elenco {shots.title} ci sono i punti di ogni colpo.',
    },
  ],
  more: {
    title: 'Come conta un foro',
    pictures: [
      { name: 'touch', caption: '**Tangenza,** quasi sempre: l’anello migliore che il foro tocca. Qui 10.' },
      { name: 'centre', caption: '**Centro:** l’anello in cui si trova il centro del foro. Qui 9.' },
      { name: 'outward', caption: '**Verso l’esterno:** l’anello migliore intorno a tutto il foro. Qui 8.' },
    ],
    points: [
      '**Le regole** sono quelle della tua disciplina su questo bersaglio. Senza disciplina, sono quelle della gara con la distanza più vicina.',
      '**La misura del foro** è il calibro di controllo della gara se hai scelto una disciplina, altrimenti il diametro della palla della tua cartuccia. Se uno non è noto, l’app prende l’altro.',
      '**Più visuali:** ognuna ha il proprio centro e i propri anelli. I colpi su una visuale di prova e i colpi esclusi non contano né per il punteggio né per la rosata.',
      '**Punti interi o decimali:** si conta come nella tua disciplina, quasi sempre in punti interi. Se contano i punti interi e il bersaglio permette i decimali, la somma in decimali sta accanto in piccolo. Se la tua disciplina conta i decimali, compare solo questa somma. Una mouche non aggiunge punti.',
    ],
  },
  trouble: [
    '**Il tuo bersaglio non è nell’elenco:** tocca {setup.face}, poi {face.add}. Inserisci il diametro del 10, l’intervallo e la visuale nera. L’app lo tiene su questo dispositivo e lo mette nei file che salvi.',
    '**Nessun punteggio:** scegli un bersaglio o conferma quello suggerito. Alcuni bersagli richiedono anche la {setup.distance} o la {setup.discipline}, impostata o confermata. Le sole velocità non hanno punteggio.',
    '**La misura del foro è sconosciuta:** scegli il tuo piombino, o una cartuccia con il diametro della palla.',
  ],
}
