import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Ett foto av din papperstavla ger dig träffbildens storlek.',
  steps: [
    {
      text: 'Öppna {nav.sessions} och tryck på {camera.take} eller {photo.choose}. Första gången förklarar appen kameran: tryck på {continue} och tillåt den sedan. På en dator väljer du en fotofil eller släpper den på sidan. Väljer du flera foton blir varje foto en egen träffbild, i passet för den dag då det togs.',
    },
    {
      text: 'Håll telefonen rakt framför tavlan. Få in hela tavlan i konturen och tryck på den runda knappen.',
      see: 'ditt foto, med en cirkel runt varje träff som appen hittade.',
    },
    {
      text: 'Jämför fotot med ditt papper. **Sökningen missar träffar.** Tryck på varje träff som saknar cirkel. En streckad cirkel med frågetecken räknas inte än: tryck på den och sedan på {photo.isHole} eller {photo.deleteMark}.',
      see: 'lika många markeringar som du har skjutit skott.',
    },
    {
      text: 'Se vad som står vid {setup.face}. Är det inte tavlan du sköt på, tryck där och välj din. Träffbildens storlek beror på det.',
    },
    {
      text: 'Tryck på {photo.addShots 5}, med ditt eget antal. Om appen frågar om tavlan eller skalan, kontrollera och svara ja.',
      see: 'din träffbild, med ett nummer vid varje skott.',
    },
    {
      text: 'Läs {stat.extremeSpread} högst upp. Det är träffbildens storlek: avståndet mellan de två skott som ligger längst ifrån varandra, från mitt till mitt.',
    },
  ],
  trouble: [
    '**En cirkel där det inte finns någon träff:** välj {delete} och tryck på cirkeln.',
    '**Ingen tavla hittad:** tryck på {setup.face}, välj din och tryck på {scale.fitFace}. Eller använd {scale.twoPoints}: tryck på båda ändarna av ett avstånd du känner till, till exempel en papperskant, och sedan på din riktpunkt. Skriv avståndet och tryck på {scale.use}.',
    '**Inget foto:** tryck på {sessions.withoutPhoto} och {session.addGroup}, sedan på platsen för varje skott. På en telefon med pass finns den första i menyn ⋮.',
  ],
}
