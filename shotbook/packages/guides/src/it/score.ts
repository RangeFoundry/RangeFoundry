import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook somma i tuoi punti secondo le regole della tua disciplina. Non è un risultato ufficiale.',
  steps: [
    {
      text: 'Apri una rosata con dei colpi e tocca {setup.statistics}, sotto il bersaglio.',
      note: 'Su uno schermo largo, {setup.statistics} è a destra del bersaglio.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Tocca {setup.discipline}, cerca la tua e sceglila.',
      note: 'La tua non c’è? Creala tu: {nav.library}, {library.disciplines}.',
      see: 'la distanza e il bersaglio di questa disciplina.',
    },
    {
      text: 'Hai sparato così? Tocca {setup.useBoth}.',
      note: 'Se no, scegli tu {setup.face} e {setup.distance}. Scegli anche la tua {setup.cartridge}. Se vuoi, indica la tua arma in {setup.weapon}: Shotbook la conserva in {nav.library}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Scorri in basso, tocca {group.statistics} e leggi {stat.score}.',
      note: 'Sul telefono, tocca prima {done}.',
      see: 'il totale e come è stato calcolato. Nell’elenco sotto {shots.title} ci sono i punti di ogni colpo.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'Come conta un foro',
    pictures: [
      {
        name: 'touch',
        caption: '**Anello toccato,** nella maggior parte delle gare: l’anello migliore che il foro tocca. Qui 10.',
      },
      { name: 'centre', caption: '**Centro:** l’anello in cui si trova il centro del foro. Qui 9.' },
      { name: 'outward', caption: '**Foro intero:** l’anello migliore intorno a tutto il foro. Qui 8.' },
    ],
    points: [
      '**Quali regole?** Quelle della tua disciplina su questo bersaglio. Senza disciplina, quelle della gara con la distanza più vicina alla tua, e senza distanza quelle abituali del bersaglio.',
      '**Quanto è grande il foro?** Come il calibro di controllo della gara se hai scelto una disciplina, altrimenti come il diametro della palla della tua cartuccia. Se uno non è noto, Shotbook prende l’altro. Se mancano entrambi, prende la misura che la foto mostra chiaramente, altrimenti la più piccola abituale, e lo dice se un’altra misura darebbe un altro punteggio.',
      '**Più visuali?** Ognuna ha il proprio centro e i propri anelli. I colpi su una visuale di prova e i colpi esclusi non contano né per il punteggio né per la rosata.',
      '**Un colpo ha mancato il bersaglio?** Nell’elenco {shots.title}, sotto i colpi, tocca **+** alla riga {shots.missed}. Fa allora parte dei tuoi colpi e vale 0 punti.',
      '**Punti interi o decimali?** Si conta come nella tua disciplina, quasi sempre in punti interi. Se il bersaglio permette anche i decimali, la somma in decimali sta in piccolo accanto al punteggio. Se la tua disciplina conta i decimali, vedi solo questa somma. Una mouche non aggiunge punti.',
      '**Il punteggio di tutta una sessione?** Scegli la {setup.discipline} una volta sola, in alto nella sessione: vale per tutti i suoi bersagli. Lì vedi il totale e il massimo possibile, ogni parte e quanti colpi mancano o sono di troppo. Finché ci sono bersagli da confermare, vedi il totale provvisorio e da quanti bersagli viene. In una gara combinata (Kombi) vedi anche la parte di precisione come risultato a sé.',
      '**Molte sessioni senza disciplina?** Da due in poi lo leggi in alto in {nav.stats}. Lì tocca {later.add}: una risposta vale per tutte le sessioni sullo stesso bersaglio alla stessa distanza. Le sessioni che non corrispondono restano come sono, e niente di ciò che hai inserito viene sostituito. Se chiudi la riga, torna dopo altre cinque sessioni di questo tipo.',
    ],
  },
  trouble: [
    '**Shotbook chiede se misurare di nuovo i colpi.** Hai scelto un bersaglio diverso da prima. Se i colpi sono stati misurati su una foto con gli anelli del vecchio bersaglio, il punteggio non è più giusto: tocca {photo.again.action}. Se la foto non è su questo dispositivo, scattane una nuova.',
    '**Il tuo bersaglio non è nell’elenco.** Tocca {setup.face}, poi {face.add}. Inserisci il diametro del 10, il diametro in più per anello e quello della visuale nera. Shotbook lo tiene su questo dispositivo e lo mette nei file che salvi.',
    '**Non c’è nessun punteggio.** Scegli un bersaglio o conferma quello suggerito. Alcuni bersagli richiedono anche la {setup.distance} o la {setup.discipline}, impostata o confermata. Le sole velocità non hanno punteggio.',
    '**Il punteggio si basa su un’ipotesi.** Shotbook non sa quanto sono grandi i tuoi fori, o con quali regole hai sparato. Scegli il tuo piombino, o una cartuccia con il diametro della palla.',
  ],
}
