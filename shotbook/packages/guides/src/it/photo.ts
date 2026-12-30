import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Ogni foro ha il suo segno al posto giusto, così puoi fidarti dei valori.',
  steps: [
    {
      text: 'Usa un bersaglio nuovo e metti la carta ben piana.',
      note: 'Appoggialo su una superficie opaca in tinta unita, non su un altro bersaglio. Dietro non deve esserci nulla di scuro: si vede attraverso i fori, e quelli nella visuale nera si distinguono allora a malapena. Shotbook può scambiare per fori la carta strappata, il nastro adesivo e i tratti di penna.',
      pictures: [
        { name: 'light', caption: '**✓** ben visibili' },
        { name: 'dark', caption: '**✗** sfondo scuro' },
      ],
    },
    {
      text: 'Scatta la foto di fronte, con luce uniforme.',
      note: 'Inquadra un solo bersaglio, tutto intero. Sul telefono ti aiuta il consiglio sotto il contorno.',
      pictures: [
        { name: 'good', caption: '**✓** buona' },
        { name: 'cut', caption: '**✗** tagliata' },
        { name: 'angle', caption: '**✗** di lato' },
        { name: 'glare', caption: '**✗** riflesso o ombra' },
        { name: 'blur', caption: '**✗** sfocata' },
        { name: 'pasters', caption: '**✗** strappi, bollini' },
      ],
    },
    {
      text: 'Sotto la foto, indica quali immagini mostrano un foro.',
      note: 'Shotbook non è sicuro di questi segni, quindi non contano ancora. Con una sola immagine, tocca {photo.isHole} o {photo.noneHoles 1}. Con più immagini, tocca prima ognuna che non mostra un foro, poi il pulsante con la risposta. I segni fuori dagli anelli sono già barrati: toccali solo se lì c’è un foro. Nessuna immagine? Allora non c’è niente da controllare.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tocca ogni foro che non ha un segno.',
      note: 'Shotbook segna i fori, ma qualcuno gli sfugge, anche con foto buone. Ripassa quindi i tuoi colpi uno per uno. Tieni il dito fermo su un foro per vederlo più grande: così metti un nuovo segno, anche subito accanto a un altro.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Controlla la misura dei fori.',
      note: 'Shotbook calcola il punteggio con la misura che legge sulla foto, o con una abituale. La indica solo se un’altra misura darebbe un altro punteggio. Non è la tua? Tocca {photo.changeValues} e scegli la tua {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Conta ancora una volta, poi tocca {photo.addShots 5}.',
      see: 'i tuoi colpi sulla tua foto.',
    },
  ],
  trouble: [
    '**Alcuni fori si toccano.** Possono avere un segno in comune o non averne nessuno. Sotto la foto, tocca {photo.oneMissing} e scegli il numero dei colpi. Poi tocca dove si trovano gli altri. Se lì c’è già un segno, tocca {photo.markAgain}. Shotbook non può distinguere tanti colpi in un unico foro strappato: scatta una foto tra una serie e l’altra, o usa un bersaglio nuovo.',
    '**Due colpi sono passati per lo stesso foro.** Tocca il segno di quel foro, poi {photo.markAgain}.',
    '**Shotbook ha scelto il bersaglio sbagliato.** Alcuni hanno gli stessi anelli in un’altra misura. Sotto la foto, tocca {photo.changeValues} accanto al bersaglio, poi quello su cui hai sparato. Se i colpi sono già salvati, sceglilo sotto {setup.statistics}: Shotbook chiede se misurarli di nuovo sulla loro foto.',
    '**La prima foto richiede un po’ più di tempo.** La ricerca dei fori si carica una volta, circa 1,6 MB: da sola, poco dopo l’apertura di Shotbook, o con la tua prima foto. Dopo, le foto funzionano anche senza connessione.',
  ],
}
