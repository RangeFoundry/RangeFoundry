import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Una foto del tuo bersaglio di carta ti dà la dimensione della rosata.',
  steps: [
    {
      text: 'Apri {nav.sessions} e tocca {camera.take} o {photo.choose}. La prima volta l’app spiega la fotocamera: tocca {continue}, poi consentine l’uso. Su un computer scegli un file con la foto o trascinalo sulla pagina. Se scegli più foto, ognuna diventa una rosata a sé, nella sessione del giorno in cui è stata scattata.',
    },
    {
      text: 'Tieni il telefono dritto davanti al bersaglio. Porta tutto il bersaglio nel contorno e tocca il pulsante rotondo.',
      see: 'la tua foto, con un cerchio intorno a ogni foro che l’app ha trovato.',
    },
    {
      text: 'Confronta la foto con la tua carta. **Alla ricerca sfuggono dei fori.** Tocca ogni foro senza cerchio. Un cerchio tratteggiato con un punto interrogativo non conta ancora: toccalo, poi tocca {photo.isHole} o {photo.deleteMark}.',
      see: 'tanti segni quanti colpi hai sparato.',
    },
    {
      text: 'Guarda che cosa c’è alla voce {setup.face}. Se non è quello su cui hai sparato, toccalo e scegli il tuo. La dimensione della rosata dipende da questo.',
    },
    {
      text: 'Tocca {photo.addShots 5}, con il tuo numero. Se l’app chiede del bersaglio o della scala, controlla e rispondi di sì.',
      see: 'la tua rosata, con un numero accanto a ogni colpo.',
    },
    {
      text: 'Leggi {stat.extremeSpread} in alto. È la dimensione della tua rosata: la distanza tra i due colpi più lontani, da centro a centro.',
    },
  ],
  trouble: [
    '**Un cerchio dove non c’è un foro:** scegli {delete}, poi tocca il cerchio.',
    '**Nessun bersaglio trovato:** tocca {setup.face}, scegli il tuo e tocca {scale.fitFace}. Oppure usa {scale.twoPoints}: tocca i due estremi di una distanza che conosci, per esempio un bordo della carta, poi il tuo punto mirato. Scrivi la distanza e tocca {scale.use}.',
    '**Nessuna foto:** tocca {sessions.withoutPhoto} e {session.addGroup}, poi il posto di ogni colpo. Su un telefono con sessioni il primo è nel menu ⋮.',
  ],
}
