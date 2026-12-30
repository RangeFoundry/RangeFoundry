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
      text: 'Pod fotkou řekněte, na kterých obrázcích je zásah.',
      note: 'U těchto značek si Shotbook není jistý, proto se zatím nepočítají. U jednoho obrázku klepněte na {photo.isHole} nebo {photo.noneHoles 1}. Když je jich víc, klepněte nejdřív na každý, na kterém není zásah, a pak na tlačítko s odpovědí. Značky mimo kruhy už jsou přeškrtnuté: klepněte na ně, jen když je tam zásah. Žádné obrázky? Pak není co kontrolovat.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Klepněte na každý zásah, který nemá značku.',
      note: 'Shotbook zásahy označí, ale některé přehlédne, i na dobrých fotkách. Projděte proto své rány jednu po druhé. Když na zásahu podržíte prst, uvidíte ho větší a přidáte novou značku, i těsně vedle jiné.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Zkontrolujte velikost zásahů.',
      note: 'Shotbook počítá body s velikostí, kterou přečte z fotky, nebo s obvyklou. Uvede ji, jen když by jiná velikost dala jiné body. Není to ta vaše? Klepněte na {photo.changeValues} a vyberte svůj {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Ještě jednou spočítejte značky a pak klepněte na {photo.addShots 5}.',
      see: 'své rány na své fotce.',
    },
  ],
  trouble: [
    '**Zásahy se dotýkají.** Mohou mít společnou značku, nebo žádnou. Pod fotkou klepněte na {photo.oneMissing} a vyberte počet ran. Potom klepněte tam, kde jsou ostatní. Když už tam značka je, klepněte na {photo.markAgain}. Mnoho ran v jednom roztrženém otvoru Shotbook nerozliší: foťte mezi sériemi, nebo vezměte nový terč.',
    '**Dvě rány prošly jedním otvorem.** Klepněte na značku tohoto otvoru a pak na {photo.markAgain}.',
    '**Shotbook vybral špatný terč.** Některé mají stejné kruhy v jiné velikosti. Pod fotkou klepněte vedle terče na {photo.changeValues} a pak na ten, na který jste stříleli. Pokud už jsou rány uložené, vyberte ho pod {setup.statistics}: Shotbook se zeptá, zda je má na jejich fotce změřit znovu.',
    '**První fotka trvá o něco déle.** Hledání zásahů se načte jednou, asi 1,6 MB: samo, krátce po otevření Shotbooku, nebo s první fotkou. Potom fotky fungují i bez připojení.',
  ],
}
