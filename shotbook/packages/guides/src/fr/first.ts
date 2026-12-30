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
      text: 'Sous la photo, dites quelles images montrent un impact.',
      note: 'Shotbook n’est pas sûr de ces repères, donc ils ne comptent pas encore. Pour une seule image, touchez {photo.isHole} ou {photo.noneHoles 1}. S’il y en a plusieurs, touchez d’abord chacune qui ne montre pas d’impact, puis le bouton avec la réponse. Les repères hors des zones sont déjà barrés : ne les touchez que s’il y a là un impact. Pas d’images ? Alors il n’y a rien à vérifier.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Touchez chaque impact qui n’a pas de repère.',
      note: 'Shotbook marque les impacts, mais il en oublie. Gardez donc le papier à côté de vous, passez vos coups en revue un par un et ajoutez ceux qui manquent.',
      see: 'autant de repères que de coups tirés.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Sous la photo, vérifiez quelle cible est choisie.',
      note: 'Ce n’est pas celle sur laquelle vous avez tiré ? Touchez {photo.changeValues}, puis la vôtre. La taille de votre groupement en dépend.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Touchez {photo.addShots 5}.',
      note: 'Votre bouton affiche votre nombre de coups. Au-dessus se trouvent votre score et la taille de votre groupement. Vous pourrez indiquer la distance et la cartouche plus tard. Enregistrer confirme la cible et les autres valeurs qui s’y trouvent. Quelque chose est faux ? Touchez {photo.changeValues}.',
      see: 'votre groupement, avec la valeur ou le numéro sur chaque coup.',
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
      '**Plusieurs photos ?** Choisissez-les ensemble. Chacune devient un groupement à part, dans la séance du jour où elle a été prise. Ce qui vaut pour toutes, vous l’indiquez une fois. Les petites images en haut mènent à chaque photo. Après la dernière, vous voyez la séance. Sous {session.open} se trouve ce qui n’est pas confirmé : un seul geste le reprend pour toutes les cibles. Il ne manque que la cartouche et le score est déjà là ? Alors {score.chooseCartridge} se trouve près du score. Vous avez déjà tiré sur la même cible ? Alors {session.useThese} reprend ce que vous aviez utilisé la dernière fois.',
    ],
  },
  trouble: [
    '**Il y a un repère, mais pas d’impact.** Touchez le repère, puis {photo.deleteMark}.',
    '**Aucune cible n’a été trouvée.** Touchez {setup.face}, choisissez la vôtre et touchez {scale.fitFace}.',
    '**Votre cible ne s’ajuste pas, ou n’est pas dans la liste.** Prenez {scale.twoPoints} : touchez les deux bouts d’une distance que vous connaissez, comme un bord du papier, puis votre point visé. Saisissez la distance et touchez {scale.use}.',
    '**Vous n’avez pas de photo.** Touchez {sessions.withoutPhoto}, puis l’endroit de chaque coup. Sur un téléphone, si vous avez déjà des séances, vous trouvez {sessions.withoutPhoto} dans le menu ⋮.',
  ],
}
