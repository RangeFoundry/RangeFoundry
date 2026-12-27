import type { Guide } from '../index.ts'

export const first: Guide = {
  result:
    'Photographiez votre cible en papier, vérifiez les repères, et vous connaissez la taille de votre groupement.',
  steps: [
    {
      text: 'Ouvrez {nav.sessions} et touchez {camera.take}.',
      note: 'Vous avez déjà une photo, ou vous êtes sur un ordinateur ? Touchez {photo.choose}. La première fois, Shotbook explique à quoi sert l’appareil photo : touchez {continue}, puis autorisez l’accès. Pas de cible sous la main ? Sur le premier écran, encore vide, touchez {example.try}.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Placez toute la cible dans le contour, puis touchez le bouton rond.',
      note: 'Tenez le téléphone bien droit devant la cible. De côté, les tailles peuvent être fausses.',
      see: 'votre photo, avec un repère sur chaque impact que Shotbook a trouvé.',
      pictures: [
        { name: 'camera', caption: '**✓** cible entière, bien de face' },
        { name: 'cut', caption: '**✗** coupée' },
        { name: 'angle', caption: '**✗** en biais' },
      ],
    },
    {
      text: 'Sous la photo, touchez chaque image qui ne montre pas d’impact.',
      note: 'Shotbook n’est pas sûr de ces repères, donc ils ne comptent pas encore. Touchez ensuite le bouton avec la réponse, par exemple {photo.isHole}, jusqu’à ce qu’il ne reste plus d’images. Les repères hors des zones sont déjà barrés : ne les touchez que s’il y a là un impact. Pas d’images ? Alors il n’y a rien à vérifier.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Touchez chaque impact qui n’a pas de repère.',
      note: 'Shotbook marque les impacts, mais il en oublie. Gardez donc le papier à côté de vous, passez vos coups en revue un par un et ajoutez ceux qui manquent.',
      see: 'autant de repères que de coups tirés.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Vérifiez ce qu’indique {setup.face} en haut.',
      note: 'Ce n’est pas celle sur laquelle vous avez tiré ? Touchez-la et choisissez la vôtre. La taille de votre groupement en dépend.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Touchez {photo.right 5} ou {photo.addShots 5}.',
      note: 'Votre bouton affiche votre nombre de coups. Si Shotbook pose une question sur la cible ou l’échelle, vérifiez et dites oui. Au-dessus se trouve ce qui est confirmé avec les coups. Quelque chose est faux ? Touchez {photo.changeValues}.',
      see: 'votre groupement, avec un numéro à côté de chaque coup.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Lisez {stat.extremeSpread} en haut.',
      note: 'C’est la taille de votre groupement : la distance entre les deux coups les plus éloignés l’un de l’autre, de centre à centre.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Bon à savoir',
    points: [
      '**Sur un ordinateur,** vous pouvez aussi déposer la photo sur la page.',
      '**Plusieurs photos ?** Choisissez-les ensemble. Chacune devient un groupement à part, dans la séance du jour où elle a été prise. Ce qui vaut pour toutes, vous l’indiquez une fois. Les petites images en haut mènent à chaque photo. Après la dernière, vous voyez la séance. Sous {session.open} se trouve ce qui n’est pas confirmé : un seul geste le reprend pour toutes les cibles.',
    ],
  },
  trouble: [
    '**Il y a un repère, mais pas d’impact.** Touchez le repère, puis {photo.deleteMark}.',
    '**Aucune cible n’a été trouvée.** Touchez {setup.face}, choisissez la vôtre et touchez {scale.fitFace}.',
    '**Votre cible ne s’ajuste pas, ou n’est pas dans la liste.** Prenez {scale.twoPoints} : touchez les deux bouts d’une distance que vous connaissez, comme un bord du papier, puis votre point visé. Saisissez la distance et touchez {scale.use}.',
    '**Vous n’avez pas de photo.** Touchez {sessions.withoutPhoto}, puis l’endroit de chaque coup. Sur un téléphone, si vous avez déjà des séances, vous trouvez {sessions.withoutPhoto} dans le menu ⋮.',
  ],
}
