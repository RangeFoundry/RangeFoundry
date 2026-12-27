import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Du vet vilket värde du ska titta på och hur mycket du kan lita på det.',
  steps: [
    {
      text: 'Öppna en träffbild med skott, rulla ner och tryck på {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'Läs av {stat.extremeSpread} för att berätta för andra hur stor din träffbild är.',
      note: 'Det är avståndet mellan de två skott som ligger längst ifrån varandra. De andra skotten spelar ingen roll för det.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'Läs av {stat.meanRadius} för att bedöma en uppsättning.',
      note: 'Den säger hur långt dina skott i genomsnitt ligger från träffbildens mitt. Här räknas alltså varje skott.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'Läs av {stat.cep} för att jämföra träffbilder.',
      note: 'Det är ett liknande värde: ungefär hälften av dina skott hamnar inom det här avståndet från mitten. Även Shotbook använder det för att jämföra träffbilder.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'Tryck på ett värde under {group.statistics} för att se det på tavlan.',
      note: 'På en telefon trycker du först på {overlay.title}.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'Läs av {stat.velocitySd} för hastigheter.',
      note: 'Värdet säger hur mycket de skiljer sig från sitt medelvärde: ju mindre, desto jämnare. {stat.velocityEs} är den högsta minus den lägsta.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'Hur mycket du kan lita på dem',
    pictures: [{ name: 'ranges', caption: 'Vad en standardavvikelse på 10 kan stå för.' }],
    points: [
      '**Få skott ger ungefärliga värden.** En standardavvikelse på 10 från 5 skott kan stå för allt från 6 till 29. Från 20 skott är det 8 till 15. Shotbook visar intervallet under standardavvikelsen.',
      '**Säg alltid hur många skott det var.** Med samma gevär blir träffbilder med 10 skott ungefär en fjärdedel större än med 5.',
      '**Åt vilket håll ska träffarna?** Från 5 skott står det under {stat.offset}, om {setup.distance} och riktpunkt är angivna, och det stämmer bara om fotot är rättvänt. {sight.chance} betyder: skjut mer innan du ställer om siktet.',
    ],
  },
  trouble: [
    '**Du ser inga vinklar.** Ange {setup.distance} högst upp i träffbilden, eller bekräfta förslaget.',
    '**Ett skott ska inte räknas.** Bocka för {shots.flyer} bredvid det. Gör det bara om du vet vad som gick fel.',
  ],
}
