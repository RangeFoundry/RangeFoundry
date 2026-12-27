import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Víte, na kterou hodnotu se dívat a jak moc jí můžete věřit.',
  steps: [
    {
      text: 'Otevřete skupinu s ranami, sjeďte dolů a klepněte na {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'Když chcete říct ostatním velikost skupiny, podívejte se na {stat.extremeSpread}.',
      note: 'Je to vzdálenost dvou ran, které jsou od sebe nejdál. Na ostatních ranách u ní nezáleží.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'Když chcete posoudit sestavu, podívejte se na {stat.meanRadius}.',
      note: 'Říká, jak daleko jsou vaše rány v průměru od středu skupiny. Počítá se tedy každá rána.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'Když chcete porovnat skupiny, podívejte se na {stat.cep}.',
      note: 'Je to podobná hodnota: do této vzdálenosti od středu dopadne asi polovina vašich ran. I Shotbook podle ní porovnává skupiny.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'Když chcete vidět hodnotu na terči, klepněte na ni v části {group.statistics}.',
      note: 'Na telefonu nejdřív klepněte na {overlay.title}.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'Podívejte se na {stat.velocitySd}, když chcete posoudit rychlosti.',
      note: 'Říká, jak moc se rychlosti liší od svého průměru: čím menší, tím rovnoměrnější. {stat.velocityEs} je nejvyšší rychlost minus nejnižší.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'Jak moc jim věřit',
    pictures: [{ name: 'ranges', caption: 'Co může znamenat směrodatná odchylka 10.' }],
    points: [
      '**Málo ran dává jen hrubé hodnoty.** Směrodatná odchylka 10 z 5 ran může znamenat cokoli od 6 do 29. Z 20 ran je to 8 až 15. Shotbook tento rozsah ukazuje pod odchylkou.',
      '**Vždy uveďte, kolik ran to bylo.** Se stejnou puškou vycházejí skupiny z 10 ran asi o čtvrtinu větší než skupiny z 5.',
      '**Kam se mají zásahy posunout?** Od 5 ran to stojí pod {stat.offset}, pokud je zadaná {setup.distance} a záměrný bod, a platí to, jen když fotka není otočená. {sight.chance} znamená: než přestavíte mířidla, vystřelte víc ran.',
    ],
  },
  trouble: [
    '**Nevidíte žádné úhly.** Nahoře ve skupině zadejte {setup.distance}, nebo potvrďte návrh.',
    '**Jedna rána se nemá počítat.** Zaškrtněte u ní {shots.flyer}. Udělejte to, jen když víte, co se pokazilo.',
  ],
}
