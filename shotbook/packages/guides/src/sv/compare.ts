import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Du får veta om en uppsättning är bättre, eller om det kan vara tur.',
  steps: [
    {
      text: 'Skjut en träffbild med varje uppsättning, på samma avstånd och med lika många skott. Ta minst 15 med varje, hellre 20, och 35 om du också mäter hastigheter.',
    },
    {
      text: 'Skriv under {session.notes} i passet eller träffbilden vad du har ändrat, eller tryck på en anteckning, till exempel {note.newScope}. Då vet du senare vad skillnaden beror på.',
    },
    {
      text: 'Ange {setup.distance} högst upp i båda träffbilderna. Utan det kan appen inte jämföra storlekarna.',
    },
    {
      text: 'Öppna {nav.compare}, tryck på {compare.add} och bocka för båda träffbilderna. Den första blir A. På en telefon trycker du på {nav.compare} under listan. Appen föreslår också par: tryck på ett för att jämföra det direkt.',
      see: 'en mening med svaret och en tabell under den.',
    },
    {
      text: 'Läs meningen. Den nämner värdena som skiljer sig, eller säger att ingen skillnad syns eller att skotten är för få för att avgöra. Om en rad under den nämner ett enda skott långt bort, titta på det först. I bilden har det en ring.',
    },
    {
      text: 'Leta efter värden med färgad bakgrund i tabellen. **Bakgrunden betyder att skillnaden är större än vad slumpen oftast ger.** Appen testar {stat.cep}, {stat.velocitySd} och {stat.velocityMean}. De andra får aldrig någon bakgrund.',
    },
  ],
  more: {
    title: 'Hur många skott behövs?',
    points: [
      '**Slumpen gör mycket.** Skjut 5 skott två gånger med samma gevär. I ungefär hälften av alla försök är den ena träffbilden minst 1,3 gånger så stor som den andra.',
      '**En uppsättning sprider dubbelt så mycket:** med 5 skott var visar appen det i ungefär 3 av 10 försök, med 10 i 7, med 20 nästan alltid.',
      '**En och en halv gång så mycket:** med 5 skott var i ungefär 1 av 10 försök, med 10 i 3, med 20 i mer än hälften. Med hastigheter behövs det några fler.',
    ],
  },
  trouble: [
    '**För få skott:** skjut mer med båda. Flera träffbilder räknas ihop om varje uppsättning har sitt eget pass: välj {nav.sessions} ovanför listan.',
    '**En storlek jämförs inte:** avståndet för en träffbild saknas eller är bara ett förslag. Ange eller bekräfta det högst upp i träffbilden. Ovanför tabellen säger appen vilken det är.',
    '**Inget har färgad bakgrund:** en liten skillnad kan ändå finnas. Fler skott kan visa den.',
  ],
}
