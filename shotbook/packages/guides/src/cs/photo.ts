import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Každý zásah má značku na správném místě, takže hodnotám můžete věřit.',
  steps: [
    {
      text: 'Vezměte čistý terč a papír dobře vyrovnejte.',
      note: 'Položte ho na jednobarevný matný podklad, ne na jiný terč. Za ním nemá být nic tmavého: je to vidět skrz otvory a ty v černém středu se pak dají sotva rozeznat. Roztržený papír, pásku a čáry perem může Shotbook považovat za zásahy.',
      pictures: [
        { name: 'light', caption: '**✓** dobře vidět' },
        { name: 'dark', caption: '**✗** tmavé pozadí' },
      ],
    },
    {
      text: 'Foťte přímo zepředu, v rovnoměrném světle.',
      note: 'V záběru má být jeden celý terč. Na telefonu vám pomůže rada pod obrysem.',
      pictures: [
        { name: 'good', caption: '**✓** dobře' },
        { name: 'cut', caption: '**✗** oříznuté' },
        { name: 'angle', caption: '**✗** šikmo' },
        { name: 'glare', caption: '**✗** odlesk nebo stín' },
        { name: 'blur', caption: '**✗** rozmazané' },
        { name: 'pasters', caption: '**✗** roztržené, zalepené' },
      ],
    },
    {
      text: 'Nahoře vyberte svůj {setup.cartridge}.',
      note: 'Teď Shotbook ví, jak velké zásahy jsou, a hledá znovu, pokud to pomůže. Když navrhne velikost, potvrďte ji, jen pokud odpovídá vaší střele.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'V režimu {mode.add} klepněte na každý zásah, který nemá značku.',
      note: 'Shotbook zásahy označí, ale některé přehlédne, i na dobrých fotkách. Projděte proto své rány jednu po druhé. Když na zásahu podržíte prst, uvidíte ho větší a vždy přidáte novou značku, i vedle jiné nebo na ní.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Je některá značka čárkovaná? Klepněte na ni a rozhodněte.',
      note: 'U té si Shotbook není jistý, proto se zatím nepočítá. Klepněte na {photo.isHole} nebo {photo.deleteMark}.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Ještě jednou spočítejte značky a pak klepněte na {photo.addShots 5}.',
      see: 'své rány na své fotce.',
    },
  ],
  trouble: [
    '**Zásahy se dotýkají.** Mohou mít společnou značku, nebo žádnou. Klepněte na {photo.howMany} a vyberte počet. Potom klepněte tam, kde jsou ostatní, i na značku. Mnoho ran v jednom roztrženém otvoru Shotbook nerozliší: foťte mezi sériemi, nebo vezměte nový terč.',
    '**Dvě rány prošly jedním otvorem.** Klepněte na značku tohoto otvoru a pak na {photo.markAgain}.',
    '**Shotbook vybral špatný terč.** Některé mají stejné kruhy v jiné velikosti. Klepněte na {setup.face} a pak na ten, na který jste stříleli. Pokud už jsou rány uložené, Shotbook se zeptá, zda je má na jejich fotce změřit znovu.',
    '**První fotka trvá o něco déle.** Hledání zásahů se načte jednou, asi 0,8 MB: samo, krátce po otevření Shotbooku, nebo s první fotkou. Potom fotky fungují i bez připojení.',
  ],
}
