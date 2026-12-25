import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook additionne vos points selon les règles de votre discipline. Ce n’est pas un résultat officiel.',
  steps: [
    {
      text: 'Ouvrez un groupement avec des coups. En haut, touchez le cadre avec {setup.cartridge}, {setup.face} et {setup.distance}.',
    },
    {
      text: 'Touchez {setup.discipline}, cherchez la vôtre et choisissez-la.',
      see: 'la distance et la cible de cette discipline.',
    },
    {
      text: 'Si vous avez tiré ainsi, touchez {setup.useBoth}. Sinon, choisissez vous-même {setup.face} et {setup.distance}. Choisissez aussi votre {setup.cartridge}.',
    },
    {
      text: 'Sur un téléphone, touchez {done}. Descendez, touchez {group.statistics} et lisez {stat.score}.',
      see: 'le total, et comment il a été compté. La liste {shots.title} donne les points de chaque coup.',
    },
  ],
  more: {
    title: 'Comment compte un impact',
    pictures: [
      { name: 'touch', caption: '**Au cordon,** le plus souvent : la meilleure zone que touche l’impact. Ici 10.' },
      { name: 'centre', caption: '**Centre :** la zone où se trouve le centre de l’impact. Ici 9.' },
      { name: 'outward', caption: '**Vers l’extérieur :** la meilleure zone autour de tout l’impact. Ici 8.' },
    ],
    points: [
      '**Les règles** sont celles de votre discipline sur cette cible. Sans discipline, ce sont celles de l’épreuve dont la distance est la plus proche.',
      '**La taille de l’impact** est la jauge de l’épreuve si vous avez choisi une discipline, sinon le diamètre du projectile de votre cartouche. Si l’une est inconnue, l’app prend l’autre.',
      '**Plusieurs visuels :** chacun a son centre et ses zones. Les coups sur un visuel d’essai et les coups exclus ne comptent ni pour le score ni pour le groupement.',
      '**Points entiers ou dixièmes :** le score suit les règles de votre discipline, le plus souvent en points entiers. Si les points entiers comptent et que la cible permet les dixièmes, le total au dixième est écrit en petit à côté. Si votre discipline compte les dixièmes, seul ce total est affiché. Une mouche n’ajoute pas de point.',
    ],
  },
  trouble: [
    '**Votre cible n’est pas dans la liste :** touchez {setup.face}, puis {face.add}. Saisissez le diamètre du 10, l’intervalle et le visuel. L’application la garde sur cet appareil et la met dans les fichiers que vous enregistrez.',
    '**Pas de score :** choisissez une cible ou confirmez celle qui est suggérée. Certaines cibles demandent aussi la {setup.distance} ou la {setup.discipline}, indiquée ou confirmée. Des vitesses seules n’ont pas de score.',
    '**La taille de l’impact est inconnue :** choisissez votre plomb, ou une cartouche avec un diamètre de projectile.',
  ],
}
