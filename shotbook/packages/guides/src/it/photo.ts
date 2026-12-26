import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Ogni foro ha il suo segno al posto giusto, così puoi fidarti dei valori.',
  steps: [
    {
      text: 'Usa un bersaglio nuovo e metti la carta ben piana. L’app può scambiare per fori la carta strappata, il nastro e i segni di penna.',
    },
    {
      text: 'Scatta la foto di fronte, con luce uniforme e con un solo bersaglio tutto in vista. Su un telefono segui il consiglio sotto il contorno.',
      pictures: [
        { name: 'good', caption: '**✓ Buona**' },
        { name: 'cut', caption: '**✗** tagliata' },
        { name: 'angle', caption: '**✗** di traverso' },
        { name: 'glare', caption: '**✗** riflesso, ombra' },
        { name: 'blur', caption: '**✗** sfocata' },
        { name: 'pasters', caption: '**✗** strappi, bollini' },
      ],
    },
    {
      text: 'Scegli in alto la tua {setup.cartridge}. Ora l’app sa quanto sono grandi i fori, e cerca di nuovo se serve. Se suggerisce una misura, confermala solo se è quella del tuo proiettile.',
    },
    {
      text: '**Alla ricerca sfuggono dei fori, anche con foto buone.** Ripassa i tuoi colpi uno per uno. Con {mode.add}, tocca ogni foro senza cerchio. Tieni il dito fermo sul foro per vederlo più grande.',
      pictures: [{ name: 'missed', caption: 'Un foro non ha ancora un cerchio: toccalo.' }],
    },
    {
      text: 'Un cerchio tratteggiato è incerto. Toccalo, poi tocca {photo.isHole} o {photo.deleteMark}.',
    },
    {
      text: 'Conta ancora una volta, poi tocca {photo.addShots 5}.',
      see: 'i tuoi colpi sulla tua foto.',
    },
  ],
  trouble: [
    '**I fori che si toccano** possono avere un solo cerchio o nessuno. Tocca {photo.scaleAndHoles}, scrivi quanti colpi ci sono e tocca {photo.searchAgain}. Una nuova ricerca conserva i segni che hai messo, spostato o confermato.',
    '**Due colpi in un solo foro:** tocca il cerchio di quel foro, poi {photo.markAgain}.',
    '**Alcuni bersagli hanno gli stessi anelli in un’altra misura.** Tocca {setup.face}, poi quello su cui hai sparato. Se i colpi sono già salvati, l’app chiede se misurarli di nuovo sulla loro foto.',
    '**La ricerca dei fori si carica una volta,** circa 0,8 MB: da sola, poco dopo l’apertura dell’app, o con la tua prima foto, che allora richiede un po’ più di tempo. Dopo, le foto funzionano anche senza connessione.',
  ],
}
