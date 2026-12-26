import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Le tue sessioni sono in un file e puoi portarle su un altro dispositivo.',
  steps: [
    {
      text: 'Le tue sessioni sono in questo browser, su questo dispositivo. Non c’è un account, quindi nessun altro ne ha una copia.',
    },
    {
      text: 'Apri {nav.sessions} e tocca {file.save}. Su un telefono è nel menu ⋮ accanto al titolo. Fallo dopo ogni giornata al poligono.',
      see: 'un file il cui nome finisce con .shotbook.json.',
    },
    {
      text: 'Su un altro dispositivo apri Shotbook, tocca {file.open} e scegli quel file. Su un telefono con delle sessioni, anche questo è nel menu ⋮. **Un file con più sessioni sostituisce quelle sul dispositivo,** quindi salvale prima.',
    },
    {
      text: 'Per una sola sessione, tocca ⋮ accanto alla sessione, poi {session.saveFile}. Su un computer è la freccia ↓ accanto. {file.open} aggiunge un file con una sessione a quelle dell’altro dispositivo.',
    },
    {
      text: 'Su iPhone o iPad metti Shotbook nella schermata Home: in Safari tocca «Condividi», poi «Aggiungi alla schermata Home». **Safari può eliminare le tue sessioni se non torni per una settimana.** Con l’app nella schermata Home non lo fa. Quell’app all’inizio è vuota, quindi apri lì il tuo file.',
    },
  ],
  more: {
    title: 'Buono a sapersi',
    points: [
      '**Senza connessione:** dopo la prima visita, Shotbook si apre anche offline. La ricerca dei fori nelle foto si carica una volta: da sola, poco dopo l’apertura dell’app, o con la tua prima foto.',
      '**Per mostrare un risultato a qualcuno,** apri la rosata, tocca ⋮ in alto e poi {result.picture}.',
      '**Le foto non sono nel file.** Restano sul dispositivo con cui le hai scattate.',
      '**Uno Shotbook più vecchio** sostituisce tutte le sue sessioni, anche con un file di una sola sessione. Aggiornalo prima.',
    ],
  },
  trouble: [
    '**In alto c’è** {save.notSaved}**:** tocca {save.toFile} prima di chiudere la pagina.',
    '**Una finestra privata, o un browser che blocca i dati dei siti,** non conserva nulla. Salva un file prima di chiudere.',
    '**Cancelli i dati del browser:** così elimini anche le tue sessioni. Salva prima un file.',
  ],
}
