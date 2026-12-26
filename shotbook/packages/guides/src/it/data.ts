import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Le tue sessioni sono in un file e puoi portarle su un altro dispositivo.',
  steps: [
    {
      text: 'Apri {nav.sessions} e tocca {file.save}. Fallo dopo ogni giornata al poligono.',
      note: 'Le tue sessioni sono solo in questo browser, su questo dispositivo. Non c’è un account, quindi nessun altro ne ha una copia. Sul telefono trovi {file.save} nel menu ⋮ accanto al titolo.',
      see: 'un file il cui nome finisce con .shotbook.json.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'Su un altro dispositivo apri Shotbook, tocca {file.open} e scegli quel file.',
      note: '**Un file con più sessioni sostituisce quelle sul dispositivo,** quindi salvale prima. Sul telefono, se hai già delle sessioni, anche {file.open} è nel menu ⋮.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'Per una sola sessione, tocca ⋮ accanto alla sessione, poi {session.saveFile}.',
      note: 'Al computer usa la freccia ↓ accanto alla sessione. Se il file ha una sola sessione, {file.open} la aggiunge a quelle dell’altro dispositivo.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'Su iPhone o iPad, metti Shotbook nella schermata Home.',
      note: '**Safari può eliminare le tue sessioni se non torni per una settimana.** Con Shotbook nella schermata Home non lo fa. Apri Shotbook in Safari, tocca {install.action} in alto (il telefono con la freccia) o in {nav.settings} e segui i passaggi. Nella schermata Home Shotbook all’inizio è vuoto, quindi apri lì il tuo file.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Buono a sapersi',
    points: [
      '**Senza connessione?** Dopo la prima visita, Shotbook si apre anche offline. La ricerca dei fori nelle foto si carica una volta: da sola, poco dopo l’apertura di Shotbook, o con la tua prima foto.',
      '**Per mostrare un risultato a qualcuno,** apri la rosata, tocca ⋮ in alto e poi {result.picture}.',
      '**Su carta o in PDF:** apri una sessione, una rosata, un confronto o i risultati di una disciplina e tocca {print}. Per una sessione o una rosata può essere nel menu ⋮. Dalla finestra di stampa puoi anche salvare un PDF. Shotbook sulla schermata Home di un iPhone o iPad non può stampare. Salva lì un file, aprilo in Safari o su un computer e stampa da lì.',
      '**Le foto non sono nel file.** Restano sul dispositivo con cui le hai scattate.',
      '**Una versione più vecchia di Shotbook** sostituisce tutte le sue sessioni, anche con un file di una sola sessione. Prima aggiornala.',
    ],
  },
  trouble: [
    '{save.notSaved} **appare in alto.** Tocca {save.toFile} prima di chiudere la pagina.',
    '**Usi una finestra privata, o un browser che blocca i dati dei siti.** Lì non resta nulla. Salva un file prima di chiudere.',
    '**Vuoi cancellare i dati del browser.** Così elimini anche le tue sessioni. Salva prima un file.',
  ],
}
