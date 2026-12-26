import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook sečte vaše body podle pravidel vaší disciplíny. Není to oficiální výsledek.',
  steps: [
    {
      text: 'Otevřete skupinu s ranami a klepněte na pole nahoře.',
      note: 'Je to pole s údaji {setup.cartridge}, {setup.face} a {setup.distance}.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Klepněte na {setup.discipline}, najděte svou a vyberte ji.',
      see: 'vzdálenost a terč této disciplíny.',
    },
    {
      text: 'Souhlasí to? Klepněte na {setup.useBoth}.',
      note: 'Pokud ne, vyberte {setup.face} a {setup.distance} sami. Vyberte také svůj {setup.cartridge}.',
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
      { name: 'touch', caption: '**Dotyk,** u většiny soutěží: nejlepší kruh, kterého se zásah dotkne. Zde 10.' },
      { name: 'centre', caption: '**Střed:** kruh, ve kterém leží střed zásahu. Zde 9.' },
      { name: 'outward', caption: '**Směrem ven:** nejlepší kruh kolem celého zásahu. Zde 8.' },
    ],
    points: [
      '**Podle kterých pravidel?** Podle pravidel vaší disciplíny na tomto terči. Bez disciplíny platí pravidla soutěže, která je vaší vzdálenosti nejblíž.',
      '**Jak velký je zásah?** Jako kalibr pro hodnocení v soutěži, pokud jste vybrali disciplínu, jinak jako průměr střely vašeho náboje. Když jedno není známo, Shotbook vezme druhé.',
      '**Více černých středů?** Každý má svůj střed a kruhy. Rány na nástřelný střed a vyřazené rány se nepočítají do bodů ani do skupiny.',
      '**Celé body, nebo desetiny?** Počítá se jako ve vaší disciplíně, většinou v celých bodech. Pokud terč umožňuje i desetiny, je součet na desetiny malým písmem vedle bodů. Pokud vaše disciplína počítá desetiny, vidíte jen tento součet. Vnitřní desítka body nepřidá.',
    ],
  },
  trouble: [
    '**Shotbook se ptá, zda má rány změřit znovu.** Vybrali jste jiný terč než předtím. Pokud jsou vaše rány z fotky, klepněte na {photo.again.action}: byly změřené podle kruhů starého terče, takže body by byly špatně.',
    '**Váš terč v seznamu není.** Klepněte na {setup.face}, pak na {face.add}. Zadejte průměr desítky, o kolik je každý kruh širší, a průměr černého středu. Shotbook ho uloží v tomto zařízení a přidá do souborů, které ukládáte.',
    '**Nejsou tam žádné body.** Vyberte terč, nebo potvrďte navržený. Některé terče potřebují i údaj {setup.distance} nebo {setup.discipline}, zadaný nebo potvrzený. Samotné rychlosti body nemají.',
    '**Velikost zásahu není známa.** Vyberte svou diabolku, nebo náboj s průměrem střely.',
  ],
}
