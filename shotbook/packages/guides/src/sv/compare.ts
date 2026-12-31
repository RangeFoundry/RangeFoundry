import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Du får veta om den ena uppsättningen är bättre, eller om det kan vara slumpen.',
  steps: [
    {
      text: 'Skjut en träffbild med varje uppsättning.',
      note: 'Skjut båda samma dag och växelvis: fem med A, fem med B, och så om igen; blir det flera träffbilder får varje uppsättning sitt eget pass. Håll samma avstånd och skjut lika många skott med varje. Ta minst 15, hellre 20, och 35 om du också mäter hastigheter. Med färre kan slumpen dölja skillnaden.',
    },
    {
      text: 'Skriv vad du har ändrat under {session.notes}.',
      note: 'Skriv själv eller tryck på ett förslag, till exempel {note.newScope}. Då vet du senare vad skillnaden beror på. Anteckningen finns i passet och i var och en av dess träffbilder.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Ange {setup.distance} i båda träffbilderna.',
      note: 'Utan det kan Shotbook inte jämföra deras storlekar.',
    },
    {
      text: 'Öppna {nav.stats}, tryck på {compare.this}, sedan på {compare.add} och bocka för båda träffbilderna.',
      note: 'Den äldre blir A. Tryck sedan på {compare.this} under listan. Shotbook föreslår också par: tryck på ett för att jämföra det direkt.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Läs meningen med svaret.',
      note: 'Den nämner värdena som skiljer sig. Eller så säger den att ingen skillnad syns, eller att skotten är för få för att avgöra. Om en rad under den nämner ett enda skott som ligger långt från de andra, titta på det först. I bilden har det en ring.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Leta efter färgade värden i tabellen.',
      note: '**Färgat betyder: skillnaden är större än slumpen brukar ge.** Shotbook testar {stat.cep}, {stat.velocitySd} och {stat.velocityMean}. De andra färgas aldrig.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: 'Hur många skott behövs?',
    pictures: [
      { name: 'tries', caption: 'I hur många av 10 försök Shotbook visar att den ena uppsättningen sprider mer.' },
    ],
    points: [
      '**Slumpen gör mycket.** Skjut 5 skott två gånger med samma gevär. I ungefär hälften av alla försök är den ena träffbilden minst 1,3 gånger så stor som den andra.',
      '**Sprider den ena uppsättningen dubbelt så mycket?** Med 5 skott per uppsättning visar Shotbook det i ungefär 3 av 10 försök, med 10 i 7, med 20 nästan alltid.',
      '**En och en halv gång så mycket?** Med 5 skott per uppsättning i ungefär 1 av 10 försök, med 10 i 3, med 20 i mer än hälften. Om du också mäter hastigheter behövs det några fler.',
    ],
  },
  trouble: [
    '**Skotten är för få för att avgöra.** Skjut mer med båda. Flera träffbilder räknas ihop om varje uppsättning har sitt eget pass: välj {nav.sessions} ovanför listan.',
    '**En storlek jämförs inte.** Avståndet för en träffbild saknas eller är bara ett förslag. Ange eller bekräfta det i träffbilden. Ovanför tabellen säger Shotbook vilken det är.',
    '**Inget är färgat.** En liten skillnad kan ändå finnas. Fler skott kan visa den.',
  ],
}
