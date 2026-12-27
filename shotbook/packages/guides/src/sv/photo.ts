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
      text: 'Välj din {setup.cartridge} högst upp.',
      note: 'Nu vet Shotbook hur stora träffarna är och söker igen om det hjälper. Om det föreslår en storlek, bekräfta den bara om den stämmer med din kula.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Välj {mode.add} och tryck på varje träff som saknar markering.',
      note: 'Shotbook markerar träffarna men missar några, även på bra foton. Gå därför igenom dina skott ett i taget. Låt fingret vila på en träff, så visas den förstorad och får alltid en ny markering, även bredvid eller på en annan.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Är en markering streckad? Tryck på den och bestäm.',
      note: 'Shotbook vet inte säkert här, så markeringen räknas inte än. Tryck på {photo.isHole} eller {photo.deleteMark}.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Räkna en gång till och tryck sedan på {photo.addShots 5}.',
      see: 'dina skott på ditt foto.',
    },
  ],
  trouble: [
    '**Träffar går i varandra.** De kan dela på en markering eller inte ha någon. Tryck på {photo.howMany} och välj antalet. Tryck sedan där de andra är, även på en markering. Många skott i ett enda uppslitet hål kan Shotbook inte skilja åt: ta foton mellan serierna eller använd en ny tavla.',
    '**Två skott gick genom samma hål.** Tryck på hålets markering och sedan på {photo.markAgain}.',
    '**Shotbook valde fel tavla.** Vissa har samma ringar i en annan storlek. Tryck på {setup.face} och sedan på den du sköt på. Om skotten redan är sparade frågar Shotbook om de ska mätas igen på fotot.',
    '**Det första fotot tar lite längre tid.** Träffsökningen laddas en gång, ungefär 0,8 MB: av sig själv strax efter att Shotbook har öppnats, eller med ditt första foto. Sedan fungerar foton även utan anslutning.',
  ],
}
