import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Varje träff har sin markering på rätt plats, så du kan lita på värdena.',
  steps: [
    {
      text: 'Använd en ny tavla och lägg papperet plant.',
      note: 'Lägg den på ett enfärgat, matt underlag, inte på en annan tavla. Det ska inte finnas något mörkt bakom den: det syns genom hålen, och de i det svarta är då svåra att se. Shotbook kan ta rivet papper, tejp och pennstreck för träffar.',
      pictures: [
        { name: 'light', caption: '**✓** syns bra' },
        { name: 'dark', caption: '**✗** mörkt bakom' },
      ],
    },
    {
      text: 'Ta fotot rakt framifrån, i jämnt ljus.',
      note: 'Ha en enda hel tavla i bild. På en telefon får du hjälp av texten under konturen.',
      pictures: [
        { name: 'good', caption: '**✓** bra' },
        { name: 'cut', caption: '**✗** avskuret' },
        { name: 'angle', caption: '**✗** snett' },
        { name: 'glare', caption: '**✗** reflex eller skugga' },
        { name: 'blur', caption: '**✗** suddigt' },
        { name: 'pasters', caption: '**✗** rivet, klistrat' },
      ],
    },
    {
      text: 'Säg under fotot vilka bilder som visar en träff.',
      note: 'Shotbook är inte säker på de här markeringarna, så de räknas inte än. Vid en enda bild trycker du på {photo.isHole} eller {photo.noneHoles 1}. Vid flera trycker du först på varje bild som inte visar en träff, sedan på knappen med svaret. Markeringar utanför ringarna är redan överstrukna: tryck bara på dem om det är en träff där. Inga bilder? Då finns det inget att kontrollera.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tryck på varje träff som saknar markering.',
      note: 'Shotbook markerar träffarna men missar några, även på bra foton. Gå därför igenom dina skott ett i taget. Låt fingret vila på en träff, så visas den förstorad och får en ny markering, även tätt bredvid en annan.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Kontrollera träffarnas storlek.',
      note: 'Shotbook räknar poängen med storleken som det läser av på fotot, eller med en vanlig. Den nämns bara om en annan storlek skulle ge andra poäng. Är det inte din? Tryck på {photo.changeValues} och välj din {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Räkna en gång till och tryck sedan på {photo.addShots 5}.',
      see: 'dina skott på ditt foto.',
    },
  ],
  trouble: [
    '**Träffar går i varandra.** De kan dela på en markering eller inte ha någon. Tryck på {photo.oneMissing} under fotot och välj antalet skott. Tryck sedan där de andra är. Finns det redan en markering där, tryck på {photo.markAgain}. Många skott i ett enda uppslitet hål kan Shotbook inte skilja åt: ta foton mellan serierna eller använd en ny tavla.',
    '**Två skott gick genom samma hål.** Tryck på hålets markering och sedan på {photo.markAgain}.',
    '**Shotbook valde fel tavla.** Vissa har samma ringar i en annan storlek. Tryck på {photo.changeValues} bredvid tavlan under fotot och sedan på den du sköt på. Om skotten redan är sparade väljer du den under {setup.statistics}: Shotbook frågar om de ska mätas igen på fotot.',
    '**Det första fotot tar lite längre tid.** Träffsökningen laddas en gång, ungefär 1,6 MB: av sig själv strax efter att Shotbook har öppnats, eller med ditt första foto. Sedan fungerar foton även utan anslutning.',
  ],
}
