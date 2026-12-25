import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook räknar ihop dina poäng enligt reglerna för din gren. Det är inget officiellt resultat.',
  steps: [
    {
      text: 'Öppna en träffbild med skott. Högst upp trycker du på rutan med {setup.cartridge}, {setup.face} och {setup.distance}.',
    },
    {
      text: 'Tryck på {setup.discipline}, sök efter din och välj den.',
      see: 'avståndet och tavlan för den här grenen.',
    },
    {
      text: 'Om du sköt så, tryck på {setup.useBoth}. Annars väljer du {setup.face} och {setup.distance} själv. Välj också din {setup.cartridge}.',
    },
    {
      text: 'På en telefon trycker du på {done}. Rulla ner, tryck på {group.statistics} och läs {stat.score}.',
      see: 'summan och hur den räknades. Listan {shots.title} har poängen för varje skott.',
    },
  ],
  more: {
    title: 'Så räknas en träff',
    pictures: [
      { name: 'touch', caption: '**Beröring,** oftast: den bästa ring som träffen rör vid. Här 10.' },
      { name: 'centre', caption: '**Mitt:** ringen som träffens mitt ligger i. Här 9.' },
      { name: 'outward', caption: '**Utåt:** den bästa ringen runt hela träffen. Här 8.' },
    ],
    points: [
      '**Reglerna** är de som din gren har för den här tavlan. Utan gren är de från tävlingen med närmaste avstånd.',
      '**Träffens storlek** är tävlingens tolk om du har valt en gren, annars kuldiametern för din patron. Om den ena är okänd tar appen den andra.',
      '**Flera svarta ytor:** var och en har sin egen mitt och egna ringar. Skott på en provyta och uteslutna skott räknas varken för poängen eller för träffbilden.',
      '**Hela poäng eller decimaler:** poängen räknas som i din gren, oftast i hela poäng. Om hela poäng räknas och tavlan tillåter decimaler står summan med decimaler bredvid i liten text. Om din gren räknar decimaler visas bara den summan. En innertia ger inga extra poäng.',
    ],
  },
  trouble: [
    '**Din tavla finns inte i listan:** tryck på {setup.face} och sedan på {face.add}. Skriv in tians diameter, steget och den svarta ytan. Appen behåller den på den här enheten och tar med den i filerna du sparar.',
    '**Inga poäng:** välj en tavla eller bekräfta den föreslagna. Vissa tavlor behöver också {setup.distance} eller {setup.discipline}, angivet eller bekräftat. Enbart hastigheter ger inga poäng.',
    '**Träffens storlek är okänd:** välj din luftvapenkula, eller en patron med kuldiameter.',
  ],
}
