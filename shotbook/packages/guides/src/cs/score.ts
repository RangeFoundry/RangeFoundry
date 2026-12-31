import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook sečte vaše body podle pravidel vaší disciplíny. Není to oficiální výsledek.',
  steps: [
    {
      text: 'Otevřete skupinu s ranami a pod terčem klepněte na {setup.statistics}.',
      note: 'Na široké obrazovce najdete {setup.statistics} vpravo vedle terče.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Klepněte na {setup.discipline}, najděte svou a vyberte ji.',
      note: 'Vaše tam není? Vytvořte si ji: {nav.library}, {library.disciplines}.',
      see: 'vzdálenost a terč této disciplíny.',
    },
    {
      text: 'Souhlasí to? Klepněte na {setup.useBoth}.',
      note: 'Pokud ne, vyberte {setup.face} a {setup.distance} sami. Vyberte také svůj {setup.cartridge}. Pokud chcete, zadejte v poli {setup.weapon} i svou zbraň: Shotbook ji uchová v části {nav.library}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Sjeďte dolů, klepněte na {group.statistics} a přečtěte si {stat.score}.',
      note: 'Na telefonu nejdřív klepněte na {done}.',
      see: 'součet a to, jak se bodovalo. V seznamu pod {shots.title} jsou body každé rány.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'Jak se zásah počítá',
    pictures: [
      { name: 'touch', caption: '**Dotyk,** u většiny disciplín: nejlepší kruh, kterého se zásah dotkne. Zde 10.' },
      { name: 'centre', caption: '**Střed:** kruh, ve kterém leží střed zásahu. Zde 9.' },
      { name: 'outward', caption: '**Celý zásah:** nejlepší kruh kolem celého zásahu. Zde 8.' },
    ],
    points: [
      '**Podle kterých pravidel?** Podle pravidel vaší disciplíny na tomto terči. Když žádnou nevyberete, platí pravidla té, jejíž vzdálenost je nejblíž vaší, a bez vzdálenosti obvyklá pravidla terče.',
      '**Jak velký je zásah?** Jako kalibr pro hodnocení ve vaší disciplíně, pokud jste ji vybrali, jinak jako průměr střely vašeho náboje. Když jedno není známo, Shotbook vezme druhé. Když není známo ani jedno, vezme velikost, kterou fotka jasně ukazuje, jinak nejmenší obvyklou, a řekne to, pokud by jiná velikost dala jiné body.',
      '**Více černých středů?** Každý má svůj střed a kruhy. Rány na nástřelný střed a vyřazené rány se nepočítají do bodů ani do skupiny.',
      '**Rána šla mimo terč?** V seznamu {shots.title} klepněte pod ranami u {shots.missed} na **+**. Patří pak k vašim ranám a má 0 bodů.',
      '**Celé body, nebo desetiny?** Počítá se jako ve vaší disciplíně, většinou v celých bodech. Pokud terč umožňuje i desetiny, je součet na desetiny malým písmem vedle bodů. Pokud vaše disciplína počítá desetiny, vidíte jen tento součet. Vnitřní desítka body nepřidá.',
      '**Výsledek celé střelby?** Pole {setup.discipline} nastavte jednou, nahoře ve střelbě: platí pro všechny její terče. Tam je součet a nejvyšší možný výsledek, každá část a kolik ran chybí nebo je navíc. Dokud některé terče nejsou potvrzené, vidíte průběžný součet a z kolika terčů je. U kombinované disciplíny (Kombi) má přesná část i vlastní výsledek.',
      '**Hodně střeleb bez disciplíny?** Od dvou to stojí nahoře na stránce {nav.stats}. Klepněte tam na {later.add}: jedna odpověď platí pro všechny střelby na stejný terč a stejnou vzdálenost. Střelby, které k tomu nesedí, zůstanou, jak jsou, a nic, co jste zadali, se nenahradí. Když řádek zavřete, vrátí se po dalších pěti takových střelbách.',
    ],
  },
  trouble: [
    '**Shotbook se ptá, zda má rány změřit znovu.** Vybrali jste jiný terč než předtím. Pokud byly rány změřeny na fotce podle kruhů starého terče, body teď nesedí: klepněte na {photo.again.action}. Pokud fotka není v tomto zařízení, pořiďte novou.',
    '**Váš terč v seznamu není.** Klepněte na {setup.face}, pak na {face.add}. Zadejte průměr desítky, o kolik je každý kruh širší, a průměr černého středu. Shotbook ho uloží v tomto zařízení a přidá do souborů, které ukládáte.',
    '**Nejsou tam žádné body.** Vyberte terč, nebo potvrďte navržený. Některé terče potřebují i údaj {setup.distance} nebo {setup.discipline}, zadaný nebo potvrzený. Samotné rychlosti body nemají.',
    '**Body vycházejí z předpokladu.** Shotbook neví, jak velké jsou vaše zásahy nebo podle kterých pravidel jste stříleli. Vyberte svou diabolku, nebo náboj s průměrem střely.',
  ],
}
