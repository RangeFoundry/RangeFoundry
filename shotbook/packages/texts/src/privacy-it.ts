import type { PrivacyPolicy } from './privacy.ts'

export const it: PrivacyPolicy = {
  title: 'Informativa sulla privacy',
  scope: {
    title: '1. Ambito di applicazione',
    text: [
      'La presente informativa fornisce, ai sensi degli art. 13 e 14 del regolamento generale sulla protezione dei dati (GDPR), le informazioni sul trattamento dei dati personali nell’uso dell’app Shotbook e della pagina iniziale di RangeFoundry nonché in caso di contatto, di utilizzo delle presenze di RangeFoundry presso altri fornitori e di sponsorizzazione.',
    ],
  },
  controller: {
    title: '2. Titolare del trattamento',
    text: ['Il titolare del trattamento ai sensi dell’art. 4, punto 7), del GDPR è:'],
  },
  hosting: {
    title: '3. Messa a disposizione dell’app e della pagina iniziale (hosting)',
    text: [
      '**Dati trattati:** l’app e la pagina iniziale sono messe a disposizione tramite il servizio GitHub Pages. Per ragioni tecniche, ogni richiesta di un file comunica a tale servizio il Suo indirizzo IP, il momento della richiesta, il file richiesto e le informazioni inviate dal Suo browser, in particolare su browser, sistema operativo, lingua e pagina visitata in precedenza. Secondo GitHub, l’indirizzo IP dei visitatori è registrato e conservato a fini di sicurezza.',
      'I file sono richiesti anche quando il browser cerca una nuova versione dell’app, la carica o carica in anticipo componenti per l’uso senza connessione a internet. L’app e la pagina iniziale non incorporano file da server di altri fornitori. Il titolare del trattamento non conserva direttamente i dati indicati e non riceve da GitHub alcun registro degli accessi.',
      '**Finalità:** fornitura e aggiornamento dell’app e della pagina iniziale, uso dell’app senza connessione a internet, sicurezza del funzionamento.',
      '**Base giuridica:** art. 6, par. 1, lett. f), del GDPR. Il legittimo interesse del titolare del trattamento consiste nel mettere a disposizione l’app e la pagina iniziale in modo sicuro e affidabile. Ciò non è tecnicamente possibile senza il trattamento dell’indirizzo IP.',
      '**Destinatari:** GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Paesi Bassi, e GitHub, Inc., 88 Colin P. Kelly Jr. St., San Francisco, CA 94107, USA; secondo GitHub anche società affiliate, tra cui Microsoft, e fornitori di servizi di GitHub. I dettagli del trattamento da parte di GitHub sono contenuti nella relativa informativa sulla privacy.',
      '**Trasferimento verso paesi terzi:** secondo le proprie indicazioni, GitHub tratta dati personali anche negli USA e in altri paesi. Per gli USA esiste una decisione di adeguatezza della Commissione europea a favore delle imprese certificate nell’ambito del quadro UE-USA per la protezione dei dati personali (art. 45 del GDPR, decisione di esecuzione (UE) 2023/1795); GitHub è certificata in tale ambito. Per i trasferimenti verso paesi privi di una decisione di adeguatezza, GitHub dichiara di utilizzare di norma le clausole contrattuali tipo della Commissione europea (art. 46, par. 2, lett. c), del GDPR, decisione di esecuzione (UE) 2021/914). Il testo delle clausole è disponibile al link riportato sotto.',
      '**Periodo di conservazione:** GitHub non indica un termine fisso. Secondo GitHub, la durata dipende dalla finalità della raccolta e dagli obblighi di legge.',
      '**Comunicazione dei dati:** non è un obbligo legale o contrattuale né un requisito necessario per la conclusione di un contratto. Senza la trasmissione dell’indirizzo IP, tuttavia, l’app e la pagina iniziale non possono essere consultate.',
    ],
  },
  hostPolicy: 'Informativa sulla privacy di GitHub (in inglese)',
  clauses: 'Clausole contrattuali tipo, decisione di esecuzione (UE) 2021/914',
  device: {
    title: '4. Archiviazione sul Suo dispositivo',
    text: [
      'L’app archivia le seguenti informazioni negli spazi di archiviazione previsti a tal fine dal Suo browser (IndexedDB, Local Storage, Session Storage, Cache Storage). L’app e la pagina iniziale non impostano cookie.',
      '**Registrazioni:** sessioni con le informazioni da Lei inserite, ad esempio data, luogo, condizioni, colpi, velocità e note, i Suoi bersagli, le Sue armi, le Sue munizioni, compresi i dati di ricarica da Lei inseriti, le Sue discipline e le foto delle Sue rosate. La finalità è la tenuta delle Sue registrazioni.',
      '**Impostazioni:** lingua, unità, visualizzazione e preferiti scelti, avvisi già letti o chiusi, momento dell’ultimo salvataggio e, fino alla chiusura della scheda, posizioni di scorrimento delle viste aperte. La finalità è fornire l’app nello stato da Lei scelto.',
      '**File di programma:** i file dell’app, compresa la ricerca dei fori. La finalità è l’uso dell’app senza connessione a internet.',
      '**Accesso a informazioni del browser:** l’app legge informazioni dal Suo browser, ad esempio la lingua preferita, il tipo di browser, la presenza di una fotocamera e il tipo di connessione a internet. La finalità è adattare l’app al Suo dispositivo. L’app non archivia né trasmette queste informazioni; ciò che il browser invia di per sé alla richiesta di file è descritto nella sezione 3.',
      '**Base giuridica:** l’archiviazione e l’accesso sono disciplinati dal § 25 della legge tedesca sulla protezione dei dati nelle telecomunicazioni e nei servizi digitali (TDDDG). Il consenso di cui al § 25, comma 1, TDDDG non è necessario. Shotbook è offerta come app che tiene le Sue registrazioni sul dispositivo e che è utilizzabile, compresa la ricerca dei fori, senza connessione a internet; l’archiviazione e l’accesso servono unicamente a fornire questo servizio da Lei espressamente richiesto e sono a tal fine strettamente necessari (§ 25, comma 2, n. 2, TDDDG). Le informazioni non sono utilizzate per altre finalità, in particolare per riconoscere gli utenti, per misurare l’audience o per scopi pubblicitari. Nella misura in cui l’archiviazione e l’accesso costituiscano anche un trattamento di dati personali da parte del titolare del trattamento, la base giuridica è l’art. 6, par. 1, lett. f), del GDPR; il legittimo interesse consiste nella fornitura di questo servizio.',
      '**Destinatari:** nessuno. L’app non trasmette le informazioni archiviate né al titolare del trattamento, né a GitHub, né ad altri terzi. Il titolare del trattamento non vi ha accesso e pertanto non può consultarle, rettificarle, cancellarle o ripristinarle. L’eventuale inclusione in un backup o in una sincronizzazione da parte del Suo browser o sistema operativo dipende dalle relative impostazioni.',
      '**Periodo di conservazione:** le informazioni restano archiviate finché Lei non le cancella. Può cancellare nell’app le sessioni, i Suoi bersagli, le Sue armi, le Sue munizioni, le Sue discipline e le foto; un bersaglio, un’arma, una munizione o una disciplina che ha cancellato non vengono più proposti, ma i relativi dati restano archiviati per le rosate già registrate. Tutte le informazioni si cancellano con i dati dei siti nel Suo browser. L’app cancella i file di programma delle versioni precedenti dopo un aggiornamento. Se un aggiornamento modifica il formato dei dati archiviati, l’app conserva inoltre su questo dispositivo la copia precedente delle Sue registrazioni, affinché non vadano perse dopo un aggiornamento difettoso. Tale copia può contenere anche voci che Lei ha nel frattempo cancellato. Viene cancellata al primo salvataggio dopo la scadenza di 30 giorni, o anche prima se lo spazio di archiviazione è insufficiente. Alcuni browser cancellano autonomamente le informazioni dopo un lungo periodo di inutilizzo.',
      '**Comunicazione dei dati:** è facoltativa. Senza l’archiviazione, le Sue registrazioni e impostazioni non sono disponibili a un successivo utilizzo.',
    ],
  },
  photos: {
    title: '5. Fotocamera, sensore di movimento, foto e file',
    text: [
      '**Fotocamera:** l’app accede alla fotocamera solo se Lei apre la ripresa nell’app e l’accesso è consentito nel browser. L’audio non viene registrato.',
      '**Sensore di movimento:** mentre la fotocamera è aperta nell’app, questa analizza l’inclinazione del dispositivo per mostrare indicazioni su come tenerlo. I valori non vengono archiviati.',
      '**Foto:** l’app analizza sul Suo dispositivo le foto scattate o scelte per riconoscere il bersaglio e i fori. Dei dati di scatto (Exif) di una foto utilizza solo il momento dello scatto e l’orientamento dell’immagine. L’immagine archiviata per una rosata non contiene né dati di posizione né dati della fotocamera. Una foto che Lei passa a Shotbook da un’altra app è conservata temporaneamente sul dispositivo fino all’acquisizione; in mancanza di acquisizione, viene cancellata a un avvio successivo dell’app.',
      '**File e immagini dei risultati:** l’app tratta sul Suo dispositivo i file che Lei apre. Se salva un file o condivide un risultato come immagine, è Lei a determinare la posizione di salvataggio o il destinatario.',
      '**Finalità, base giuridica, destinatari e periodo di conservazione:** la finalità è l’esecuzione della funzione da Lei scelta. Per il resto si applica la sezione 4. L’uso di queste funzioni è facoltativo; i colpi possono essere inseriti anche senza fotocamera e senza foto.',
    ],
  },
  contact: {
    title: '6. Contatto',
    text: [
      '**Dati trattati:** se prende contatto per e-mail o con un altro mezzo indicato nelle note legali, il titolare del trattamento tratta i Suoi dati di contatto nonché il contenuto e il momento della Sua comunicazione.',
      '**Finalità:** gestione della Sua richiesta e risposta alla stessa nonché, ove necessario, accertamento, esercizio o difesa di un diritto in sede giudiziaria.',
      '**Base giuridica:** art. 6, par. 1, lett. f), del GDPR. Il legittimo interesse del titolare del trattamento consiste nel gestire le richieste a lui rivolte e nell’accertare, esercitare o difendere un diritto in sede giudiziaria. Se esercita diritti previsti dal GDPR, la base giuridica è l’art. 6, par. 1, lett. c), del GDPR in combinato disposto con l’art. 12 del GDPR.',
      '**Destinatari:** i fornitori di posta elettronica utilizzati dal titolare del trattamento, Proton AG (Proton Mail), Route de la Galaise 32, 1228 Plan-les-Ouates, Ginevra, Svizzera, e Hetzner Online GmbH, Industriestr. 25, 91710 Gunzenhausen, Germania.',
      '**Trasferimento verso paesi terzi:** il trasferimento a Proton AG in Svizzera si basa sulla decisione di adeguatezza della Commissione europea relativa alla Svizzera (art. 45 del GDPR, decisione 2000/518/CE). Secondo Proton, i server di Proton Mail si trovano esclusivamente in Svizzera, in Germania e in Norvegia. Secondo le proprie indicazioni, Hetzner tratta i dati all’interno dell’Unione europea.',
      '**Periodo di conservazione:** i dati sono cancellati non appena la Sua richiesta è stata definitivamente trattata, salvo che una disposizione di legge ne imponga la conservazione o che i dati siano necessari per l’accertamento, l’esercizio o la difesa di un diritto in sede giudiziaria.',
      '**Comunicazione dei dati:** non è un obbligo legale o contrattuale né un requisito necessario per la conclusione di un contratto. Senza dati di contatto, tuttavia, non è possibile rispondere alla Sua richiesta.',
    ],
  },
  links: {
    title: '7. Link ad altri fornitori e presenze proprie',
    text: [
      'L’app e la pagina iniziale contengono link a pagine di altri fornitori, ad esempio GitHub, Discord, YouTube e federazioni di tiro sportivo. Solo quando Lei apre un link il Suo browser stabilisce una connessione con il relativo fornitore e gli trasmette in particolare il Suo indirizzo IP. Il trattamento da parte di tali fornitori è disciplinato dalle rispettive informative sulla privacy.',
      '**Presenze proprie:** RangeFoundry gestisce presenze presso GitHub (indirizzi nella sezione 3), Discord (Discord Netherlands BV, Schiphol Boulevard 195, 1118 BG Schiphol, Paesi Bassi) e YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irlanda). Se Lei vi partecipa o si rivolge tramite queste al titolare del trattamento, quest’ultimo tratta il Suo nome utente, i dati pubblici del Suo profilo nonché il contenuto e il momento dei Suoi contributi e delle Sue comunicazioni. Le finalità sono la gestione della Sua richiesta, lo sviluppo del software e la moderazione; la base giuridica è l’art. 6, par. 1, lett. f), del GDPR, il legittimo interesse consiste in tali finalità. I contributi pubblici, ad esempio le segnalazioni di errori su GitHub, sono consultabili da chiunque, quelli sul server Discord dai suoi membri. In deroga alla sezione 6, tali contributi restano conservati finché sono necessari per la tracciabilità dello sviluppo o dello scambio; resta impregiudicato il Suo diritto alla cancellazione (art. 17 del GDPR). Per le comunicazioni non pubbliche si applica il periodo di conservazione di cui alla sezione 6, nella misura in cui il titolare del trattamento possa cancellarle presso il fornitore.',
      '**Sponsorizzazione tramite GitHub Sponsors:** se Lei sponsorizza il progetto, il titolare del trattamento riceve da GitHub informazioni sulla Sua sponsorizzazione, in particolare nome utente, importo e momento nonché, nella misura in cui GitHub li comunichi, nome e indirizzo e-mail. Le finalità sono la gestione e la documentazione della sponsorizzazione. La base giuridica è l’art. 6, par. 1, lett. f), del GDPR, il legittimo interesse consiste in tali finalità; nella misura in cui sussistano obblighi fiscali, la base giuridica è l’art. 6, par. 1, lett. c), del GDPR. Le informazioni sono cancellate non appena non sono più necessarie a tal fine e i termini legali di conservazione sono scaduti.',
    ],
  },
  automated: {
    title: '8. Processo decisionale automatizzato',
    text: [
      'Non esiste alcun processo decisionale automatizzato, compresa la profilazione, ai sensi dell’art. 22, par. 1 e 4, del GDPR.',
    ],
  },
  rights: {
    title: '9. Diritti dell’interessato',
    text: [
      'Alle condizioni previste dalla legge, Lei ha nei confronti del titolare del trattamento il diritto di accesso ai dati personali che La riguardano (art. 15 del GDPR), il diritto di rettifica (art. 16 del GDPR), il diritto alla cancellazione (art. 17 del GDPR) e il diritto di limitazione di trattamento (art. 18 del GDPR). Il diritto alla portabilità dei dati (art. 20 del GDPR) sussiste solo nella misura in cui il trattamento si basi sul consenso o su un contratto e sia effettuato con mezzi automatizzati.',
      'Per esercitarli è sufficiente una comunicazione ai dati di contatto indicati nella sezione 2. Il titolare del trattamento non dispone dei dati registrati da GitHub; i diritti su tali dati possono essere esercitati anche direttamente nei confronti di GitHub.',
    ],
  },
  objection: {
    title: '10. Diritto di opposizione',
    text: [
      '**Lei ha il diritto di opporsi in qualsiasi momento, per motivi connessi alla Sua situazione particolare, al trattamento dei dati personali che La riguardano ai sensi dell’art. 6, par. 1, lett. f), del GDPR (art. 21, par. 1, del GDPR).** Il titolare del trattamento si astiene allora dal trattare ulteriormente i dati personali, salvo che dimostri l’esistenza di motivi legittimi cogenti per procedere al trattamento che prevalgono sui Suoi interessi, diritti e libertà, oppure che il trattamento serva per l’accertamento, l’esercizio o la difesa di un diritto in sede giudiziaria. L’opposizione può essere inviata senza formalità ai dati di contatto indicati nella sezione 2.',
    ],
  },
  complaint: {
    title: '11. Diritto di proporre reclamo a un’autorità di controllo',
    text: [
      'Fatto salvo ogni altro ricorso, Lei ha il diritto di proporre reclamo a un’autorità di controllo, segnatamente nello Stato membro in cui risiede abitualmente, lavora oppure del luogo ove si è verificata la presunta violazione, qualora ritenga che il trattamento dei dati personali che La riguardano violi il GDPR (art. 77 del GDPR). L’autorità di controllo competente per il titolare del trattamento è:',
    ],
  },
  changes: {
    title: '12. Modifiche della presente informativa',
    text: [
      'La presente informativa è adeguata quando lo richiedono modifiche dell’app, dei servizi utilizzati o della normativa. Fa fede la versione di volta in volta pubblicata su questa pagina.',
    ],
  },
  version: 'Versione del {date}. Fa fede la versione tedesca.',
}
