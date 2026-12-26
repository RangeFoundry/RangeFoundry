import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook räknar ihop dina poäng enligt reglerna för din gren. Det är inget officiellt resultat.',
  steps: [
    {
      text: 'Öppna en träffbild med skott och tryck på rutan högst upp.',
      note: 'Det är den med {setup.cartridge}, {setup.face} och {setup.distance}.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Tryck på {setup.discipline}, sök efter din och välj den.',
      see: 'avståndet och tavlan för den här grenen.',
    },
    {
      text: 'Var det så du sköt? Tryck på {setup.useBoth}.',
      note: 'Om inte, välj {setup.face} och {setup.distance} själv. Välj också din {setup.cartridge}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Rulla ner, tryck på {group.statistics} och läs av {stat.score}.',
      note: 'På en telefon trycker du först på {done}.',
      see: 'summan och hur den räknades. Listan under {shots.title} har poängen för varje skott.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'Så räknas en träff',
    pictures: [
      { name: 'touch', caption: '**Beröring,** i de flesta tävlingar: den bästa ring som träffen rör vid. Här 10.' },
      { name: 'centre', caption: '**Mitt:** ringen som träffens mitt ligger i. Här 9.' },
      { name: 'outward', caption: '**Utåt:** den bästa ringen runt hela träffen. Här 8.' },
    ],
    points: [
      '**Vilka regler?** De som din gren har för den här tavlan. Utan gren gäller reglerna för den tävling vars avstånd ligger närmast ditt.',
      '**Hur stor är träffen?** Lika stor som tävlingens tolk om du har valt en gren, annars som kuldiametern för din patron. Om den ena är okänd tar Shotbook den andra.',
      '**Flera svarta ytor?** Var och en har sin egen mitt och egna ringar. Skott på en provyta och uteslutna skott räknas varken i poängen eller i träffbilden.',
      '**Hela poäng eller decimaler?** Poängen räknas som i din gren, oftast i hela poäng. Om tavlan också tillåter decimaler står summan av dem bredvid i liten text. Om din gren räknar decimaler ser du bara den summan. En innertia ger inga extra poäng.',
    ],
  },
  trouble: [
    '**Shotbook frågar om skotten ska mätas igen.** Du har valt en annan tavla än förut. Om dina skott kommer från ett foto, tryck på {photo.again.action}: de mättes efter ringarna på den gamla, så poängen skulle bli fel.',
    '**Din tavla finns inte i listan.** Tryck på {setup.face} och sedan på {face.add}. Skriv in tians diameter, den ökade diametern per ring och den svarta ytans diameter. Shotbook behåller den på den här enheten och tar med den i filerna du sparar.',
    '**Det finns inga poäng.** Välj en tavla eller bekräfta den föreslagna. För vissa tavlor måste du också ange eller bekräfta {setup.distance} eller {setup.discipline}. Enbart hastigheter ger inga poäng.',
    '**Träffens storlek är okänd.** Välj din luftvapenkula, eller en patron med kuldiameter.',
  ],
}
