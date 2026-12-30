import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Fotografera din papperstavla, kontrollera markeringarna, så vet du hur stor din träffbild är.',
  steps: [
    {
      text: 'Öppna {nav.sessions} och tryck på {camera.take}.',
      note: 'Har du redan ett foto, eller sitter du vid en dator? Tryck på {photo.choose}. Första gången förklarar Shotbook kameran: tryck på {continue} och tillåt den sedan. Ingen tavla till hands? Tryck på {example.try} på den tomma första skärmen.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Få in hela tavlan i konturen och tryck på den runda knappen.',
      note: 'Håll telefonen rakt framför tavlan. Från sidan kan storlekarna bli fel.',
      see: 'ditt foto, med en markering på varje träff som Shotbook hittade.',
      pictures: [
        { name: 'camera', caption: '**✓** hela tavlan, rakt framifrån' },
        { name: 'cut', caption: '**✗** avskuren' },
        { name: 'angle', caption: '**✗** snett' },
      ],
    },
    {
      text: 'Säg under fotot vilka bilder som visar en träff.',
      note: 'Shotbook är inte säker på de här markeringarna, så de räknas inte än. Vid en enda bild trycker du på {photo.isHole} eller {photo.noneHoles 1}. Vid flera trycker du först på varje bild som inte visar en träff, sedan på knappen med svaret. Markeringar utanför ringarna är redan överstrukna: tryck bara på dem om det är en träff där. Inga bilder? Då finns det inget att kontrollera.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tryck på varje träff som saknar markering.',
      note: 'Shotbook markerar träffarna men missar några. Ha därför papperet bredvid dig, gå igenom dina skott ett i taget och lägg till det som fattas.',
      see: 'lika många markeringar som du har skjutit skott.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Kontrollera under fotot vilken tavla som är vald.',
      note: 'Är det inte den du sköt på? Tryck på {photo.changeValues} och sedan på din. Träffbildens storlek beror på det.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Tryck på {photo.addShots 5}.',
      note: 'På din knapp står ditt eget antal. Ovanför står dina poäng och träffbildens storlek. Avståndet och patronen kan du ange senare. När du sparar bekräftas tavlan och de andra värdena som står där. Är något fel? Tryck på {photo.changeValues}.',
      see: 'din träffbild, med värdet eller numret på varje skott.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Läs av {stat.extremeSpread} högst upp.',
      note: 'Det är träffbildens storlek: avståndet mellan de två skott som ligger längst ifrån varandra, från mitt till mitt.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Bra att veta',
    points: [
      '**På en dator** kan du också släppa fotot på sidan.',
      '**Flera foton?** Välj dem tillsammans. Varje foto blir en egen träffbild, i passet för den dag då det togs. Det som gäller för alla anger du en gång. De små bilderna högst upp leder till varje foto. Efter det sista ser du passet. Under {session.open} står det som inte är bekräftat: ett tryck ställer in det för alla tavlor. Saknas bara patronen, och poängen finns redan? Då står {score.chooseCartridge} vid poängen. Har du skjutit på samma tavla förut? Då tar {session.useThese} över det du sköt med senast.',
    ],
  },
  trouble: [
    '**Det finns en markering men ingen träff.** Tryck på markeringen och sedan på {photo.deleteMark}.',
    '**Ingen tavla hittades.** Tryck på {setup.face}, välj din och tryck på {scale.fitFace}.',
    '**Din tavla passar inte, eller finns inte i listan.** Använd {scale.twoPoints}: tryck på båda ändarna av en sträcka du känner till, till exempel en papperskant, och sedan på din riktpunkt. Skriv avståndet och tryck på {scale.use}.',
    '**Du har inget foto.** Tryck på {sessions.withoutPhoto}, sedan på platsen för varje skott. Har du redan pass på telefonen finns {sessions.withoutPhoto} i menyn ⋮.',
  ],
}
