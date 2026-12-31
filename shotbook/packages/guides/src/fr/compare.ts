import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Vous apprenez si une configuration est meilleure, ou si cela peut être dû au hasard.',
  steps: [
    {
      text: 'Tirez un groupement avec chaque configuration.',
      note: 'Tirez les deux le même jour et en alternance : cinq coups avec A, cinq avec B, et on recommence ; si cela donne plusieurs groupements, chaque configuration a sa propre séance. Gardez la même distance et le même nombre de coups. Tirez au moins 15 coups avec chacune, de préférence 20, et 35 si vous mesurez aussi les vitesses. Avec moins, le hasard peut cacher la différence.',
    },
    {
      text: 'Sous {session.notes}, écrivez ce que vous avez changé.',
      note: 'Tapez-le ou touchez une suggestion, comme {note.newScope}. Plus tard, vous saurez encore d’où vient la différence. Vous retrouvez la note dans la séance et dans chacun de ses groupements.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Indiquez la {setup.distance} dans les deux groupements.',
      note: 'Sans elle, Shotbook ne peut pas comparer leurs tailles.',
    },
    {
      text: 'Ouvrez {nav.stats}, touchez {compare.this}, puis {compare.add} et cochez les deux groupements.',
      note: 'Le plus ancien devient A. Touchez ensuite {compare.this} sous la liste. Shotbook propose aussi des paires : touchez-en une pour la comparer tout de suite.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Lisez la phrase qui donne la réponse.',
      note: 'Elle nomme les valeurs qui diffèrent. Ou elle dit qu’aucune différence n’est visible, ou qu’il y a trop peu de coups pour conclure. Si une ligne en dessous signale un seul coup loin des autres, regardez-le d’abord. Sur l’image, il est entouré d’un cercle.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Cherchez les valeurs en couleur dans le tableau.',
      note: '**En couleur veut dire : la différence est plus grande que ce que le hasard produit d’habitude.** Shotbook teste {stat.cep}, {stat.velocityMean} et {stat.velocitySd}. Les autres ne sont jamais en couleur.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: 'Combien de coups faut-il ?',
    pictures: [
      { name: 'tries', caption: 'Combien de fois sur 10 Shotbook montre qu’une configuration disperse plus.' },
    ],
    points: [
      '**Le hasard pèse lourd.** Tirez deux fois 5 coups avec la même carabine. Environ une fois sur deux, un groupement est au moins 1,3 fois aussi grand que l’autre.',
      '**Une configuration disperse deux fois plus ?** Avec 5 coups chacune, Shotbook le montre environ 3 fois sur 10, avec 10 coups 7 fois sur 10, avec 20 presque toujours.',
      '**Une fois et demie plus ?** Avec 5 coups chacune, environ 1 fois sur 10, avec 10 coups 3 fois sur 10, avec 20 plus d’une fois sur deux. Si vous mesurez aussi les vitesses, il faut un peu plus de coups.',
    ],
  },
  trouble: [
    '**Il y a trop peu de coups pour conclure.** Continuez à tirer avec les deux. Plusieurs groupements comptent ensemble si chaque configuration a sa propre séance : choisissez {nav.sessions} au-dessus de la liste.',
    '**Une taille n’est pas comparée.** La distance d’un groupement manque, ou n’est que suggérée. Indiquez-la ou confirmez-la dans ce groupement. Au-dessus du tableau, Shotbook dit lequel.',
    '**Rien n’est en couleur.** Une petite différence peut quand même exister. Plus de coups peuvent la montrer.',
  ],
}
