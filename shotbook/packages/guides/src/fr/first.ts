import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Une photo de votre cible en papier vous donne la taille de votre groupement.',
  steps: [
    {
      text: 'Ouvrez {nav.sessions} et touchez {camera.take} ou {photo.choose}. La première fois, l’app explique l’appareil photo : touchez {continue}, puis autorisez-le. Sur un ordinateur, choisissez un fichier photo ou déposez-le sur la page. Si vous choisissez plusieurs photos, chacune devient un groupement, dans la séance du jour où elle a été prise.',
    },
    {
      text: 'Tenez le téléphone bien droit devant la cible. Placez la cible entière dans le contour et touchez le bouton rond.',
      see: 'votre photo, avec un cercle autour de chaque impact que l’app a trouvé.',
    },
    {
      text: 'Comparez la photo avec votre papier. **La recherche manque des impacts.** Touchez chaque impact sans cercle. Un cercle en pointillé avec un point d’interrogation ne compte pas encore : touchez-le, puis {photo.isHole} ou {photo.deleteMark}.',
      see: 'autant de repères que de coups tirés.',
    },
    {
      text: 'Regardez ce qu’indique {setup.face}. Si ce n’est pas la cible sur laquelle vous avez tiré, touchez-la et choisissez la vôtre. La taille du groupement en dépend.',
    },
    {
      text: 'Touchez {photo.addShots 5}, avec votre propre nombre. Si l’app pose une question sur la cible ou l’échelle, vérifiez et dites oui.',
      see: 'votre groupement, avec un numéro à côté de chaque coup.',
    },
    {
      text: 'Lisez {stat.extremeSpread} en haut. C’est la taille de votre groupement : la distance entre les deux coups les plus éloignés, de centre à centre.',
    },
  ],
  trouble: [
    '**Un cercle là où il n’y a pas d’impact :** choisissez {delete}, puis touchez le cercle.',
    '**Aucune cible trouvée :** touchez {setup.face}, choisissez la vôtre et touchez {scale.fitFace}. Ou prenez {scale.twoPoints} : touchez les deux bouts d’une distance que vous connaissez, comme un bord du papier, puis votre point visé. Saisissez la distance et touchez {scale.use}.',
    '**Pas de photo :** touchez {sessions.withoutPhoto} et {session.addGroup}, puis l’endroit de chaque coup. Sur un téléphone avec des séances, le premier est dans le menu ⋮.',
  ],
}
