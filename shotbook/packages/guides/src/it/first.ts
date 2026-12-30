import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Fotografa il tuo bersaglio di carta, controlla i segni e sai quanto è grande la tua rosata.',
  steps: [
    {
      text: 'Apri {nav.sessions} e tocca {camera.take}.',
      note: 'Hai già una foto, o sei al computer? Tocca {photo.choose}. La prima volta Shotbook spiega a che cosa serve la fotocamera: tocca {continue}, poi consentine l’uso. Non hai un bersaglio a portata di mano? Nella prima schermata, ancora vuota, tocca {example.try}.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Inquadra tutto il bersaglio nel contorno, poi tocca il pulsante rotondo.',
      note: 'Tieni il telefono dritto davanti al bersaglio. Se scatti di lato, le misure possono risultare sbagliate.',
      see: 'la tua foto, con un segno su ogni foro che Shotbook ha trovato.',
      pictures: [
        { name: 'camera', caption: '**✓** bersaglio intero, di fronte' },
        { name: 'cut', caption: '**✗** tagliato' },
        { name: 'angle', caption: '**✗** di lato' },
      ],
    },
    {
      text: 'Sotto la foto, indica quali immagini mostrano un foro.',
      note: 'Shotbook non è sicuro di questi segni, quindi non contano ancora. Con una sola immagine, tocca {photo.isHole} o {photo.noneHoles 1}. Con più immagini, tocca prima ognuna che non mostra un foro, poi il pulsante con la risposta. I segni fuori dagli anelli sono già barrati: toccali solo se lì c’è un foro. Nessuna immagine? Allora non c’è niente da controllare.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tocca ogni foro che non ha un segno.',
      note: 'Shotbook segna i fori, ma qualcuno gli sfugge. Tieni quindi la carta accanto a te, ripassa i tuoi colpi uno per uno e aggiungi quelli che mancano.',
      see: 'tanti segni quanti colpi hai sparato.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Sotto la foto, controlla quale bersaglio è scelto.',
      note: 'Non è quello su cui hai sparato? Tocca {photo.changeValues}, poi il tuo. La dimensione della rosata dipende da questo.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Tocca {photo.addShots 5}.',
      note: 'Sul tuo pulsante vedi il numero dei tuoi colpi. Sopra trovi il tuo punteggio e la dimensione della rosata. La distanza e la cartuccia puoi indicarle più tardi. Salvando confermi il bersaglio e gli altri valori che trovi lì. Qualcosa non va? Tocca {photo.changeValues}.',
      see: 'la tua rosata, con il valore o il numero su ogni colpo.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Leggi {stat.extremeSpread} in alto.',
      note: 'È la dimensione della tua rosata: la distanza tra i due colpi più lontani tra loro, da centro a centro.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Buono a sapersi',
    points: [
      '**Al computer** puoi anche trascinare la foto sulla pagina.',
      '**Più foto?** Sceglile insieme. Ognuna diventa una rosata a sé, nella sessione del giorno in cui è stata scattata. Ciò che vale per tutte lo indichi una volta. Le piccole immagini in alto portano a ogni foto. Dopo l’ultima vedi la sessione. Sotto {session.open} c’è ciò che non è confermato: un tocco lo imposta per tutti i bersagli. Manca solo la cartuccia e il punteggio c’è già? Allora {score.chooseCartridge} è accanto al punteggio. Hai già tirato su quel bersaglio? Allora {session.useThese} riprende ciò che hai usato l’ultima volta.',
    ],
  },
  trouble: [
    '**C’è un segno, ma nessun foro.** Tocca il segno, poi {photo.deleteMark}.',
    '**Non è stato trovato nessun bersaglio.** Tocca {setup.face}, scegli il tuo e tocca {scale.fitFace}.',
    '**Il tuo bersaglio non si adatta, o non è nell’elenco.** Usa {scale.twoPoints}: tocca i due estremi di una distanza che conosci, per esempio un bordo del foglio, poi il tuo punto mirato. Scrivi la distanza e tocca {scale.use}.',
    '**Non hai una foto.** Tocca {sessions.withoutPhoto}, poi il punto di ogni colpo. Sul telefono, se hai già delle sessioni, trovi {sessions.withoutPhoto} nel menu ⋮.',
  ],
}
