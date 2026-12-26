import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Víte, na kterou hodnotu se dívat a jak moc jí můžete věřit.',
  steps: [
    {
      text: 'Otevřete skupinu s ranami, sjeďte dolů a klepněte na {group.statistics}.',
    },
    {
      text: '**Když chcete říct ostatním velikost skupiny,** čtěte {stat.extremeSpread}: vzdálenost dvou nejvzdálenějších ran. Na ostatních ranách u ní nezáleží.',
      pictures: [{ name: 'spread', caption: 'Počítají se dvě rány.' }],
    },
    {
      text: '**Když chcete posoudit sestavu,** čtěte {stat.meanRadius}: jak daleko jsou rány v průměru od středu skupiny.',
      pictures: [{ name: 'radius', caption: 'Počítá se každá rána.' }],
    },
    {
      text: '{stat.cep} je podobná: do této vzdálenosti od středu dopadne asi polovina ran. Aplikace podle ní porovnává skupiny.',
    },
    {
      text: '**Chcete-li vidět hodnotu na terči,** klepněte na ni v části {group.statistics}. V telefonu nejdřív klepněte na {overlay.title}.',
    },
    {
      text: '**U rychlostí** čtěte {stat.velocitySd}: jak moc se liší od svého průměru. Menší znamená vyrovnanější. {stat.velocityEs} je nejvyšší rychlost minus nejnižší.',
    },
  ],
  more: {
    title: 'Jak moc jim věřit',
    points: [
      '**Na počtu ran záleží.** Se stejnou puškou vychází skupina z 10 ran asi o čtvrtinu větší než skupina z 5. Vždy uveďte, kolik ran to bylo.',
      '**Málo ran, hrubé hodnoty.** Směrodatná odchylka 10 z 5 ran může znamenat cokoli od 6 do 29. Z 20 ran je to 8 až 15. Aplikace tento rozsah ukazuje pod odchylkou.',
    ],
  },
  trouble: [
    '**Žádné úhly:** nahoře ve skupině nastavte {setup.distance}, nebo potvrďte návrh.',
    '**Rána, která se nemá počítat:** zaškrtněte u ní {shots.flyer}. Udělejte to, jen když víte, co se pokazilo.',
  ],
}
