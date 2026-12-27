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
      text: 'Scegli in alto la tua {setup.cartridge}.',
      note: 'Ora Shotbook sa quanto sono grandi i fori, e cerca di nuovo se serve. Se suggerisce una misura, confermala solo se è quella della tua palla.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Con {mode.add}, tocca ogni foro che non ha un segno.',
      note: 'Shotbook segna i fori, ma qualcuno gli sfugge, anche con foto buone. Ripassa quindi i tuoi colpi uno per uno. Tieni il dito fermo su un foro per vederlo più grande: così metti sempre un nuovo segno, anche accanto a un altro o sopra.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Un segno è tratteggiato? Toccalo e decidi.',
      note: 'Qui Shotbook non è sicuro, quindi il segno non conta ancora. Tocca {photo.isHole} o {photo.deleteMark}.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Conta ancora una volta, poi tocca {photo.addShots 5}.',
      see: 'i tuoi colpi sulla tua foto.',
    },
  ],
  trouble: [
    '**Alcuni fori si toccano.** Possono avere un segno in comune o non averne nessuno. Tocca {photo.howMany} e scegli il numero. Poi tocca dove si trovano gli altri, anche su un segno. Shotbook non può distinguere tanti colpi in un unico foro strappato: scatta una foto tra una serie e l’altra, o usa un bersaglio nuovo.',
    '**Due colpi sono passati per lo stesso foro.** Tocca il segno di quel foro, poi {photo.markAgain}.',
    '**Shotbook ha scelto il bersaglio sbagliato.** Alcuni hanno gli stessi anelli in un’altra misura. Tocca {setup.face}, poi quello su cui hai sparato. Se i colpi sono già salvati, Shotbook chiede se misurarli di nuovo sulla loro foto.',
    '**La prima foto richiede un po’ più di tempo.** La ricerca dei fori si carica una volta, circa 0,8 MB: da sola, poco dopo l’apertura di Shotbook, o con la tua prima foto. Dopo, le foto funzionano anche senza connessione.',
  ],
}
