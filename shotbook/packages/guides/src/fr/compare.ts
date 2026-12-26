import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Vous apprenez si une configuration est meilleure, ou si cela peut être le hasard.',
  steps: [
    {
      text: 'Tirez un groupement avec chaque configuration, à la même distance et avec le même nombre de coups. Tirez au moins 15 coups avec chacune, mieux 20, et 35 si vous mesurez aussi les vitesses.',
    },
    {
      text: 'Dans la séance ou le groupement, sous {session.notes}, écrivez ce que vous avez changé ou touchez une note, par exemple {note.newScope}. Plus tard, vous saurez encore d’où vient la différence.',
    },
    {
      text: 'Indiquez la {setup.distance} en haut des deux groupements. Sans elle, l’app ne peut pas comparer les tailles.',
    },
    {
      text: 'Ouvrez {nav.compare}, touchez {compare.add} et cochez les deux groupements. Le premier devient A. Sur un téléphone, touchez {nav.compare} sous la liste. L’app propose aussi des paires : touchez-en une pour la comparer tout de suite.',
      see: 'une phrase avec la réponse, et un tableau en dessous.',
    },
    {
      text: 'Lisez la phrase. Elle nomme les valeurs qui diffèrent, ou dit qu’aucune différence n’est visible ou qu’il y a trop peu de coups pour conclure. Si une ligne en dessous nomme un seul coup très écarté, regardez-le d’abord. Sur l’image, il est entouré d’un cercle.',
    },
    {
      text: 'Cherchez dans le tableau les valeurs sur fond coloré. **Ce fond veut dire que la différence est plus grande que ce que le hasard donne le plus souvent.** L’app teste {stat.cep}, {stat.velocityMean} et {stat.velocitySd}. Les autres n’ont jamais ce fond.',
    },
  ],
  more: {
    title: 'Combien de coups faut-il ?',
    points: [
      '**Le hasard pèse lourd.** Tirez deux fois 5 coups avec la même carabine. Dans environ la moitié des essais, un groupement est au moins 1,3 fois aussi grand que l’autre.',
      '**Une configuration disperse deux fois plus :** avec 5 coups chacune, l’app le montre dans environ 3 essais sur 10, avec 10 dans 7, avec 20 presque toujours.',
      '**Une fois et demie plus :** avec 5 coups chacune dans environ 1 essai sur 10, avec 10 dans 3, avec 20 dans plus de la moitié. Avec des vitesses, il en faut un peu plus.',
    ],
  },
  trouble: [
    '**Trop peu de coups :** continuez à tirer avec les deux. Plusieurs groupements comptent ensemble si chaque configuration a sa propre séance : choisissez {nav.sessions} au-dessus de la liste.',
    '**Une taille n’est pas comparée :** la distance d’un groupement manque, ou n’est que suggérée. Indiquez-la ou confirmez-la en haut de ce groupement. Au-dessus du tableau, l’app dit lequel.',
    '**Rien n’a de fond coloré :** une petite différence peut quand même exister. Plus de coups peuvent la montrer.',
  ],
}
