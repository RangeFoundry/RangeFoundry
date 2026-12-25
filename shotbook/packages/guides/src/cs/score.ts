import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook sečte vaše body podle pravidel vaší disciplíny. Není to oficiální výsledek.',
  steps: [
    {
      text: 'Otevřete skupinu s ranami. Nahoře klepněte na pole {setup.cartridge}, {setup.face} a {setup.distance}.',
    },
    {
      text: 'Klepněte na {setup.discipline}, najděte svou a vyberte ji.',
      see: 'vzdálenost a terč této disciplíny.',
    },
    {
      text: 'Pokud jste tak stříleli, klepněte na {setup.useBoth}. Pokud ne, vyberte {setup.face} a {setup.distance} sami. Vyberte také svůj {setup.cartridge}.',
    },
    {
      text: 'Na telefonu klepněte na {done}. Sjeďte dolů, klepněte na {group.statistics} a přečtěte si {stat.score}.',
      see: 'součet a to, jak se bodovalo. V seznamu {shots.title} jsou body každé rány.',
    },
  ],
  more: {
    title: 'Jak se zásah počítá',
    pictures: [
      { name: 'touch', caption: '**Dotyk,** většinou: nejlepší kruh, kterého se zásah dotkne. Zde 10.' },
      { name: 'centre', caption: '**Střed:** kruh, ve kterém leží střed zásahu. Zde 9.' },
      { name: 'outward', caption: '**Směrem ven:** nejlepší kruh kolem celého zásahu. Zde 8.' },
    ],
    points: [
      '**Pravidla** jsou ta, která má vaše disciplína na tomto terči. Bez disciplíny platí soutěž s nejbližší vzdáleností.',
      '**Velikost zásahu** je kalibr pro hodnocení v soutěži, pokud jste vybrali disciplínu, jinak průměr střely vašeho náboje. Když jedno není známo, aplikace vezme druhé.',
      '**Více černých středů:** každý má svůj střed a kruhy. Rány na nástřelný střed a vyřazené rány se nepočítají do bodů ani do skupiny.',
      '**Celé body, nebo desetiny:** počítá se jako ve vaší disciplíně, většinou v celých bodech. Pokud se počítají celé body a terč umožňuje desetiny, je součet na desetiny vedle malým písmem. Pokud vaše disciplína počítá desetiny, je uveden jen tento součet. Vnitřní desítka body nepřidá.',
    ],
  },
  trouble: [
    '**Váš terč v seznamu není:** klepněte na {setup.face}, potom na {face.add}. Zadejte průměr desítky, krok a černý střed. Aplikace ho uloží v tomto zařízení a přidá do souborů, které ukládáte.',
    '**Bez bodů:** vyberte terč, nebo potvrďte navržený. Některé terče potřebují i údaj {setup.distance} nebo {setup.discipline}, zadaný nebo potvrzený. Samotné rychlosti body nemají.',
    '**Velikost zásahu není známa:** vyberte svou diabolku, nebo náboj s průměrem střely.',
  ],
}
