import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook räknar ihop dina poäng enligt reglerna för din gren. Det är inget officiellt resultat.',
  steps: [
    {
      text: 'Öppna en träffbild med skott och tryck på {setup.statistics}, under tavlan.',
      note: 'På en bred skärm finns {setup.statistics} till höger om tavlan.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Tryck på {setup.discipline}, sök efter din och välj den.',
      note: 'Finns inte din? Skapa den själv: {nav.library}, {library.disciplines}.',
      see: 'avståndet och tavlan för den här grenen.',
    },
    {
      text: 'Var det så du sköt? Tryck på {setup.useBoth}.',
      note: 'Om inte, välj {setup.face} och {setup.distance} själv. Välj också din {setup.cartridge}. Om du vill kan du ange ditt vapen under {setup.weapon}: Shotbook sparar det under {nav.library}.',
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
      { name: 'touch', caption: '**Beröring,** i de flesta grenar: den bästa ring som träffen rör vid. Här 10.' },
      { name: 'centre', caption: '**Mitt:** ringen som träffens mitt ligger i. Här 9.' },
      { name: 'outward', caption: '**Hela träffen:** den bästa ringen runt hela träffen. Här 8.' },
    ],
    points: [
      '**Vilka regler?** De som din gren har för den här tavlan. Om du inte har valt någon gäller reglerna för den gren vars avstånd ligger närmast ditt, och utan avstånd de vanliga för tavlan.',
      '**Hur stor är träffen?** Lika stor som tolken i din gren om du har valt en, annars som kuldiametern för din patron. Om den ena är okänd tar Shotbook den andra. Är båda okända tar det storleken som fotot tydligt visar, annars den minsta vanliga, och säger det om en annan storlek skulle ge andra poäng.',
      '**Flera svarta ytor?** Var och en har sin egen mitt och egna ringar. Skott på en provyta och uteslutna skott räknas varken i poängen eller i träffbilden.',
      '**Missade ett skott tavlan?** Tryck på **+** vid {shots.missed}, under skotten i listan {shots.title}. Det är då ett av dina skott och ger 0 poäng.',
      '**Hela poäng eller decimaler?** Poängen räknas som i din gren, oftast i hela poäng. Om tavlan också tillåter decimaler står summan av dem bredvid i liten text. Om din gren räknar decimaler ser du bara den summan. En innertia ger inga extra poäng.',
      '**Resultatet för ett helt pass?** Välj {setup.discipline} en gång, högst upp i passet: den gäller för alla tavlor. Där står summan och det högsta möjliga, varje del och hur många skott som saknas eller är för många. Så länge tavlor inte är bekräftade ser du delsumman och hur många tavlor den kommer från. I en kombinerad gren (Kombi) ser du också precisionsdelen som ett eget resultat.',
      '**Många pass utan gren?** Från två pass står det högst upp i {nav.stats}. Tryck där på {later.add}: ett svar gäller för alla pass på samma tavla och avstånd. Pass som inte passar in förblir som de är, och inget som du har angett ersätts. Stänger du raden kommer den tillbaka efter fem pass till utan gren.',
    ],
  },
  trouble: [
    '**Shotbook frågar om skotten ska mätas igen.** Du har valt en annan tavla än förut. Om skotten mättes på ett foto efter ringarna på den gamla stämmer poängen inte längre: tryck på {photo.again.action}. Om fotot inte finns på den här enheten, ta ett nytt.',
    '**Din tavla finns inte i listan.** Tryck på {setup.face} och sedan på {face.add}. Skriv in tians diameter, den ökade diametern per ring och den svarta ytans diameter. Shotbook behåller den på den här enheten och tar med den i filerna du sparar.',
    '**Det finns inga poäng.** Välj en tavla eller bekräfta den föreslagna. För vissa tavlor måste du också ange eller bekräfta {setup.distance} eller {setup.discipline}. Enbart hastigheter ger inga poäng.',
    '**Poängen bygger på ett antagande.** Shotbook vet inte hur stora dina träffar är, eller efter vilka regler du sköt. Välj din luftvapenkula, eller en patron med kuldiameter.',
  ],
}
