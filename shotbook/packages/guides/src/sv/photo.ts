import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Varje träff har sin markering på rätt plats, så du kan lita på värdena.',
  steps: [
    {
      text: 'Använd en ny tavla och lägg papperet plant. Appen kan ta rivet papper, tejp och pennstreck för träffar.',
    },
    {
      text: 'Ta fotot rakt framifrån, i jämnt ljus, med en enda hel tavla i bild. På en telefon följer du rådet under konturen.',
      pictures: [
        { name: 'good', caption: '**✓ Bra**' },
        { name: 'cut', caption: '**✗** avskuret' },
        { name: 'angle', caption: '**✗** snett' },
        { name: 'glare', caption: '**✗** reflex, skugga' },
        { name: 'blur', caption: '**✗** suddigt' },
        { name: 'pasters', caption: '**✗** rivet, lagat' },
      ],
    },
    {
      text: 'Välj din {setup.cartridge} högst upp. Nu vet appen hur stora träffarna är och söker igen om det hjälper. Om den föreslår en storlek, bekräfta bara om det stämmer.',
    },
    {
      text: '**Sökningen missar träffar, även på bra foton.** Gå igenom dina skott ett i taget. Med {mode.add} trycker du på varje träff utan cirkel. Låt fingret vila på den, så ser du den större.',
      pictures: [{ name: 'missed', caption: 'En träff har ingen cirkel än: tryck på den.' }],
    },
    {
      text: 'En streckad cirkel är osäker. Tryck på den och sedan på {photo.isHole} eller {photo.deleteMark}.',
    },
    {
      text: 'Räkna en gång till och tryck på {photo.addShots 5}.',
      see: 'dina skott på ditt foto.',
    },
  ],
  trouble: [
    '**Träffar som rör vid varandra** kan dela på en cirkel eller sakna en. Tryck på {photo.scaleAndHoles}, skriv antalet skott och tryck på {photo.searchAgain}. En ny sökning behåller de markeringar du har placerat, flyttat eller bekräftat.',
    '**Två skott genom samma hål:** tryck på cirkeln runt den träffen och sedan på {photo.markAgain}.',
    '**Vissa tavlor har samma ringar i en annan storlek.** Tryck på {setup.face} och sedan på den du sköt på. Om skotten redan är sparade frågar appen om de ska mätas igen på sitt foto.',
    '**Träffsökningen laddas en gång,** ungefär 0,8 MB: av sig själv strax efter att appen har öppnats, eller med ditt första foto, som då tar lite längre tid. Sedan fungerar foton även utan anslutning.',
  ],
}
