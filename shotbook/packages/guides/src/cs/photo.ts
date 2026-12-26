import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Každý zásah má značku na správném místě, takže hodnotám můžete věřit.',
  steps: [
    {
      text: 'Vezměte čistý terč a položte papír rovně. Roztržený papír, pásku a čáry perem může aplikace považovat za zásahy.',
    },
    {
      text: 'Foťte přímo zepředu, v rovnoměrném světle, s jedním celým terčem v záběru. Na telefonu se řiďte radou pod obrysem.',
      pictures: [
        { name: 'good', caption: '**✓ Dobře**' },
        { name: 'cut', caption: '**✗** uříznuté' },
        { name: 'angle', caption: '**✗** z úhlu' },
        { name: 'glare', caption: '**✗** odlesk, stín' },
        { name: 'blur', caption: '**✗** rozmazané' },
        { name: 'pasters', caption: '**✗** roztržené, zalepené' },
      ],
    },
    {
      text: 'Nahoře vyberte svůj {setup.cartridge}. Teď aplikace ví, jak velké zásahy jsou, a hledá znovu, pokud to pomůže. Když navrhne velikost, potvrďte ji, jen pokud souhlasí.',
    },
    {
      text: '**Hledání přehlíží zásahy i na dobrých fotkách.** Projděte své rány jednu po druhé. V režimu {mode.add} klepněte na každý zásah bez kroužku. Když na něm prst podržíte, uvidíte ho větší.',
      pictures: [{ name: 'missed', caption: 'Jeden zásah ještě nemá kroužek: klepněte na něj.' }],
    },
    {
      text: 'Čárkovaný kroužek je nejistý. Klepněte na něj a pak na {photo.isHole} nebo {photo.deleteMark}.',
    },
    {
      text: 'Ještě jednou je spočítejte a klepněte na {photo.addShots 5}.',
      see: 'své rány na své fotce.',
    },
  ],
  trouble: [
    '**Zásahy, které se dotýkají,** mohou mít společný kroužek, nebo žádný. Klepněte na {photo.scaleAndHoles}, zadejte počet ran a klepněte na {photo.searchAgain}. Nové hledání zachová značky, které jste umístili, přesunuli nebo potvrdili.',
    '**Dvě rány jedním otvorem:** klepněte na kroužek tohoto zásahu a pak na {photo.markAgain}.',
    '**Některé terče mají stejné kruhy v jiné velikosti.** Klepněte na {setup.face} a pak na ten, na který jste stříleli. Pokud už jsou rány uložené, aplikace se zeptá, zda je má na jejich fotce změřit znovu.',
    '**Hledání zásahů se načte jednou,** asi 0,8 MB: samo, krátce po otevření aplikace, nebo s první fotkou, která pak trvá o něco déle. Potom fotky fungují i bez připojení.',
  ],
}
