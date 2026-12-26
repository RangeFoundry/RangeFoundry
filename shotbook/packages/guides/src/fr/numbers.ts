import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Vous savez quelle valeur regarder, et jusqu’où vous y fier.',
  steps: [
    {
      text: 'Ouvrez un groupement avec des coups, descendez et touchez {group.statistics}.',
    },
    {
      text: '**Pour dire aux autres la taille de votre groupement,** lisez {stat.extremeSpread} : la distance entre les deux coups les plus éloignés. Les autres coups n’y changent rien.',
      pictures: [{ name: 'spread', caption: 'Deux coups comptent.' }],
    },
    {
      text: '**Pour juger une configuration,** lisez {stat.meanRadius} : à quelle distance du centre du groupement se trouvent vos coups, en moyenne.',
      pictures: [{ name: 'radius', caption: 'Chaque coup compte.' }],
    },
    {
      text: '{stat.cep} est semblable : environ la moitié des coups tombe à cette distance du centre ou plus près. L’app s’en sert pour comparer les groupements.',
    },
    {
      text: '**Pour voir une valeur sur la cible,** touchez-la sous {group.statistics}. Sur un téléphone, touchez d’abord {overlay.title}.',
    },
    {
      text: '**Pour les vitesses,** lisez {stat.velocitySd} : à quel point elles s’écartent de leur moyenne. Plus petit veut dire plus régulier. {stat.velocityEs} est la plus rapide moins la plus lente.',
    },
  ],
  more: {
    title: 'Jusqu’où s’y fier',
    points: [
      '**Le nombre de coups compte.** Avec la même carabine, les groupements de 10 sont environ un quart plus grands que ceux de 5. Dites toujours combien de coups c’était.',
      '**Peu de coups, valeurs approximatives.** Un écart-type de 10 sur 5 coups peut représenter tout entre 6 et 29. Sur 20 coups, c’est entre 8 et 15. L’app affiche cette plage sous l’écart-type.',
    ],
  },
  trouble: [
    '**Pas d’angles :** indiquez la {setup.distance} en haut du groupement, ou confirmez celle qui est suggérée.',
    '**Un coup qui ne doit pas compter :** cochez {shots.flyer} à côté. Faites-le seulement si vous savez ce qui a mal tourné.',
  ],
}
