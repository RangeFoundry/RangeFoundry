import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Zjistíte, zda je jedna sestava lepší, nebo zda to může být náhoda.',
  steps: [
    {
      text: 'Vystřelte s každou sestavou skupinu, na stejnou vzdálenost a se stejným počtem ran. Vystřelte aspoň po 15, lépe po 20, a po 35, když měříte i rychlosti.',
    },
    {
      text: 'Ve střelbě nebo skupině napište do pole {session.notes}, co jste změnili, nebo klepněte na poznámku, třeba {note.newScope}. Později tak budete vědět, čím rozdíl vznikl.',
    },
    {
      text: 'Nahoře v obou skupinách nastavte {setup.distance}. Bez ní aplikace nemůže velikosti porovnat.',
    },
    {
      text: 'Otevřete {nav.compare}, klepněte na {compare.add} a zaškrtněte obě skupiny. První bude A. Na telefonu klepněte pod seznamem na {nav.compare}. Aplikace také nabízí dvojice: klepnutím na některou ji hned porovnáte.',
      see: 'větu s odpovědí a pod ní tabulku.',
    },
    {
      text: 'Přečtěte si větu. Uvádí hodnoty, které se liší, nebo říká, že se rozdíl neprokázal nebo že ran je příliš málo. Pokud řádek pod ní uvádí jedinou vzdálenou ránu, podívejte se nejdřív na ni. Na obrázku je v kroužku.',
    },
    {
      text: 'Hledejte v tabulce podbarvené hodnoty. **Podbarvení znamená, že rozdíl je větší, než by většinou byl náhodou.** Aplikace ověřuje {stat.cep}, {stat.velocitySd} a {stat.velocityMean}. Ostatní podbarvené nikdy nejsou.',
    },
  ],
  more: {
    title: 'Kolik ran je potřeba?',
    points: [
      '**Náhoda dělá hodně.** Vystřelte dvakrát 5 ran ze stejné pušky. Asi v polovině všech pokusů je jedna skupina aspoň 1,3krát větší než druhá.',
      '**Jedna sestava má dvojnásobný rozptyl:** s 5 ranami to aplikace ukáže asi ve 3 z 10 pokusů, s 10 v 7, s 20 téměř vždy.',
      '**Jedenapůlkrát větší:** s 5 ranami asi v 1 z 10 pokusů, s 10 ve 3, s 20 ve více než polovině. S rychlostmi je potřeba o něco více ran.',
    ],
  },
  trouble: [
    '**Příliš málo ran:** střílejte s oběma dál. Několik skupin se počítá dohromady, když má každá sestava svou vlastní střelbu: nad seznamem vyberte {nav.sessions}.',
    '**Velikost se neporovnává:** některé skupině chybí vzdálenost, nebo je jen navržená. Nahoře v této skupině ji zadejte, nebo potvrďte. Nad tabulkou aplikace uvádí, která to je.',
    '**Nic není podbarvené:** malý rozdíl tam přesto může být. Více ran ho může ukázat.',
  ],
}
