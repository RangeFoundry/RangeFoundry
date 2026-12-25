import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Du vet vilket värde du ska titta på och hur mycket du kan lita på det.',
  steps: [
    {
      text: 'Öppna en träffbild med skott, rulla ner och tryck på {group.statistics}.',
    },
    {
      text: '**För att berätta för andra hur stor din träffbild är,** läs {stat.extremeSpread}: avståndet mellan de två skott som ligger längst ifrån varandra. De andra skotten spelar ingen roll för det.',
      pictures: [{ name: 'spread', caption: 'Två skott räknas.' }],
    },
    {
      text: '**För att bedöma en uppsättning,** läs {stat.meanRadius}: hur långt dina skott i genomsnitt ligger från träffbildens mitt.',
      pictures: [{ name: 'radius', caption: 'Varje skott räknas.' }],
    },
    {
      text: '{stat.cep} är liknande: ungefär hälften av skotten hamnar inom det här avståndet från mitten. Appen använder det för att jämföra träffbilder.',
    },
    {
      text: '**För att se ett värde på tavlan,** tryck på det under {group.statistics}. På en telefon trycker du först på {overlay.title}.',
    },
    {
      text: '**För hastigheter,** läs {stat.velocitySd}: hur mycket de skiljer sig från sitt medelvärde. Mindre betyder jämnare. {stat.velocityEs} är den högsta minus den lägsta.',
    },
  ],
  more: {
    title: 'Hur mycket du kan lita på dem',
    points: [
      '**Antalet skott har betydelse.** Med samma gevär blir träffbilder med 10 skott ungefär en fjärdedel större än med 5. Säg alltid hur många skott det var.',
      '**Få skott, ungefärliga värden.** En standardavvikelse på 10 från 5 skott kan stå för allt från 6 till 29. Från 20 skott är det 8 till 15. Appen visar intervallet under standardavvikelsen.',
    ],
  },
  trouble: [
    '**Inga vinklar:** ange {setup.distance} högst upp i träffbilden, eller bekräfta förslaget.',
    '**Ett skott som inte ska räknas:** bocka för {shots.flyer} bredvid det. Gör det bara om du vet vad som gick fel.',
  ],
}
