import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Zjistíte, zda je jedna sestava lepší, nebo zda to může být náhoda.',
  steps: [
    {
      text: 'Vystřelte s každou sestavou skupinu.',
      note: 'Zachovejte stejnou vzdálenost i počet ran. S každou sestavou vystřelte aspoň 15 ran, lépe 20, a 35, když měříte i rychlosti. Při menším počtu může náhoda rozdíl zakrýt.',
    },
    {
      text: 'Do pole {session.notes} napište, co jste změnili.',
      note: 'Napište to sami, nebo klepněte na návrh, třeba {note.newScope}. Později tak budete vědět, čím rozdíl vznikl. Poznámku najdete ve střelbě i v každé její skupině.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Nahoře v obou skupinách zadejte {setup.distance}.',
      note: 'Bez ní Shotbook nemůže jejich velikosti porovnat.',
    },
    {
      text: 'Otevřete {nav.compare}, klepněte na {compare.add} a zaškrtněte obě skupiny.',
      note: 'První bude A. Na telefonu pak klepněte pod seznamem na {nav.compare}. Na široké obrazovce je seznam už otevřený. Shotbook také nabízí dvojice: klepnutím na některou ji hned porovnáte.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Přečtěte si větu s odpovědí.',
      note: 'Uvádí hodnoty, které se liší. Nebo říká, že se rozdíl neprokázal, nebo že je ran na závěr příliš málo. Pokud řádek pod ní uvádí jedinou vzdálenou ránu, podívejte se nejdřív na ni. Na obrázku je v kroužku.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Hledejte v tabulce podbarvené hodnoty.',
      note: '**Podbarvení znamená, že rozdíl je větší, než jaký obvykle způsobí náhoda.** Shotbook ověřuje tyto hodnoty: {stat.cep}, {stat.velocitySd} a {stat.velocityMean}. Ostatní podbarvené nikdy nejsou.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: 'Kolik ran je potřeba?',
    pictures: [{ name: 'tries', caption: 'V kolika z 10 pokusů Shotbook ukáže, že jedna sestava má větší rozptyl.' }],
    points: [
      '**Náhoda má velký vliv.** Vystřelte dvakrát 5 ran ze stejné pušky. Asi v polovině všech pokusů je jedna skupina aspoň 1,3krát větší než druhá.',
      '**Má jedna sestava dvojnásobný rozptyl?** S 5 ranami z každé to Shotbook ukáže asi ve 3 z 10 pokusů, s 10 v 7, s 20 téměř vždy.',
      '**Jedenapůlkrát větší?** S 5 ranami z každé asi v 1 z 10 pokusů, s 10 ve 3, s 20 ve více než polovině. Když měříte i rychlosti, je potřeba o něco více ran.',
    ],
  },
  trouble: [
    '**Ran je na závěr příliš málo.** Vystřelte s oběma další rány. Několik skupin se počítá dohromady, když má každá sestava svou vlastní střelbu: nad seznamem vyberte {nav.sessions}.',
    '**Velikost se neporovnává.** Některé skupině chybí vzdálenost, nebo je jen navržená. Nahoře v této skupině ji zadejte, nebo potvrďte. Nad tabulkou Shotbook uvádí, která to je.',
    '**Nic není podbarvené.** Malý rozdíl tam přesto může být. Více ran ho může ukázat.',
  ],
}
