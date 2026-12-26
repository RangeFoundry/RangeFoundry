import type { PrivacyPolicy } from './privacy.ts'

export const it: PrivacyPolicy = {
  short:
    '**In breve:** le tue sessioni e le tue foto restano sul tuo dispositivo. Non ci sono account, cookie, pubblicità né statistiche su quello che fai. Quando l’app si carica, il nostro fornitore di hosting GitHub vede il tuo indirizzo IP.',
  scope: 'Questa pagina vale per Shotbook e per la pagina iniziale di RangeFoundry.',
  responsible: 'Titolare del trattamento',
  device: {
    title: 'Che cosa resta sul tuo dispositivo',
    text: [
      '**I tuoi dati:** il browser salva su questo dispositivo le sessioni, i tuoi bersagli e le foto delle tue rosate. Noi non li riceviamo e non possiamo vederli.',
      '**Le tue impostazioni:** per esempio lingua, unità e colori, e quali avvisi hai già visto.',
      '**L’app stessa:** i suoi file e la ricerca dei fori, perché funzioni senza connessione.',
      'Senza tutto questo l’app non potrebbe fare ciò per cui la apri. Per questo non chiede il consenso (nel diritto tedesco: § 25, comma 2, n. 2 TDDDG).',
      'Resta tutto finché non lo elimini. Nell’app puoi eliminare le sessioni, i tuoi bersagli e le foto; per eliminare tutto in una volta, cancella i dati del sito nel browser. Alcuni browser lo eliminano anche da soli, se non torni per un po’.',
    ],
  },
  photos: {
    title: 'Fotocamera e foto',
    text: [
      'La fotocamera si accende solo se lo vuoi tu, e il browser te lo chiede la prima volta. L’app elabora le foto e l’inclinazione del telefono sul tuo dispositivo, non su un server.',
      'Quando salvi un file o condividi un risultato come immagine, decidi tu dove va.',
    ],
  },
  hosting: {
    title: 'Quando l’app si carica',
    text: [
      'Shotbook e la pagina iniziale sono ospitati su GitHub Pages. Quando li apri, o quando l’app si aggiorna, GitHub riceve il tuo indirizzo IP e i soliti dati tecnici, per esempio l’ora, il file richiesto e il browser. GitHub salva l’indirizzo IP per motivi di sicurezza. Noi non vediamo questi registri.',
      '**Perché:** senza un indirizzo IP nessun server può rispondere. La base giuridica è il nostro legittimo interesse a offrire l’app in modo sicuro e affidabile (art. 6, par. 1, lett. f GDPR).',
      '**Chi li riceve:** GitHub B.V. nei Paesi Bassi, GitHub, Inc. negli Stati Uniti, società del gruppo come Microsoft e i loro fornitori.',
      '**Stati Uniti:** GitHub è certificata secondo il quadro UE-USA per la protezione dei dati. La Commissione europea ha stabilito che questo quadro offre una protezione adeguata (art. 45 GDPR). GitHub usa anche le clausole contrattuali tipo dell’UE (art. 46 GDPR). L’informativa di GitHub contiene i link a entrambi.',
      '**Per quanto tempo:** GitHub non indica una durata fissa. Conserva i dati finché lo richiedono lo scopo o la legge.',
    ],
  },
  hostPolicy: 'Informativa sulla privacy di GitHub (in inglese)',
  contact: {
    title: 'Quando ci contatti',
    text: [
      'Usiamo il tuo messaggio e i tuoi recapiti solo per risponderti. È un nostro legittimo interesse (art. 6, par. 1, lett. f GDPR). Ci aiuta il nostro fornitore di posta elettronica. Eliminiamo tutto quando la questione è chiusa e nessuna legge ci obbliga a conservarlo.',
    ],
  },
  links: {
    title: 'Link ad altri siti',
    text: [
      'I link, per esempio a GitHub, Discord o YouTube, non trasmettono nulla finché non li apri. Poi valgono le regole dell’altro sito.',
    ],
  },
  rights: {
    title: 'I tuoi diritti',
    text: [
      'Puoi chiedere quali dati abbiamo su di te, farli correggere o eliminare e farne limitare l’uso. Dove la legge lo prevede, li ricevi anche in un formato comune (artt. 15-20 GDPR). Basta un’e-mail.',
      'Puoi presentare un reclamo a un’autorità per la protezione dei dati, per esempio dove vivi (art. 77 GDPR).',
      'Non sei obbligato a darci dati. Ma senza un indirizzo IP l’app non può caricarsi, e senza i tuoi recapiti non possiamo risponderti. Non ci sono decisioni automatizzate su di te.',
    ],
  },
  objection: {
    title: 'Il tuo diritto di opposizione',
    text: [
      '**Quando usiamo dati in base a un legittimo interesse, puoi opporti in qualsiasi momento, per motivi legati alla tua situazione particolare (art. 21 GDPR).** Basta un’e-mail. In quel caso smettiamo, a meno che non prevalgano motivi legittimi cogenti o i dati non ci servano per far valere diritti in giudizio.',
    ],
  },
  version: 'Versione del {date}. Fa fede la versione tedesca.',
}
