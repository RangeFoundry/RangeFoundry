import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Vous savez quelle valeur regarder, et jusqu’où vous y fier.',
  steps: [
    {
      text: 'Ouvrez un groupement avec des coups, descendez et touchez {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'Lisez {stat.extremeSpread} pour donner la taille de votre groupement.',
      note: 'C’est la distance entre les deux coups les plus éloignés l’un de l’autre. Les autres coups n’y changent rien.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'Pour juger une configuration, lisez {stat.meanRadius}.',
      note: 'Il dit à quelle distance du centre du groupement se trouvent vos coups, en moyenne. Chaque coup compte donc.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'Pour comparer des groupements, lisez {stat.cep}.',
      note: 'C’est une valeur semblable : environ la moitié de vos coups tombe à cette distance du centre ou plus près. Shotbook s’en sert aussi pour comparer les groupements.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'Pour voir une valeur sur la cible, touchez-la sous {group.statistics}.',
      note: 'Sur un téléphone, touchez d’abord {overlay.title}.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'Pour les vitesses, lisez {stat.velocitySd}.',
      note: 'Cette valeur dit à quel point elles s’écartent de leur moyenne : plus elle est petite, plus c’est régulier. {stat.velocityEs}, c’est la plus rapide moins la plus lente.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'Jusqu’où s’y fier',
    pictures: [{ name: 'ranges', caption: 'Ce que peut représenter un écart-type de 10.' }],
    points: [
      '**Peu de coups donnent des valeurs approximatives.** Un écart-type de 10 sur 5 coups peut représenter n’importe quelle valeur de 6 à 29. Sur 20 coups, c’est de 8 à 15. Shotbook affiche cette plage sous l’écart-type.',
      '**Indiquez toujours le nombre de coups.** Avec la même carabine, les groupements de 10 sont plus grands d’environ un quart que ceux de 5.',
      '**Dans quel sens déplacer les impacts ?** À partir de 5 coups, c’est écrit sous {stat.offset} si {setup.distance} et point visé sont indiqués, et ce n’est juste que si la photo est à l’endroit. {sight.chance} veut dire : tirez davantage avant de régler la visée.',
    ],
  },
  trouble: [
    '**Vous ne voyez pas d’angles.** Indiquez la {setup.distance} en haut du groupement, ou confirmez celle qui est suggérée.',
    '**Un coup ne doit pas compter.** Cochez {shots.flyer} à côté. Faites-le seulement si vous savez ce qui a mal tourné.',
  ],
}
