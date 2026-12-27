import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook additionne vos points selon les règles de votre discipline. Ce n’est pas un résultat officiel.',
  steps: [
    {
      text: 'Ouvrez un groupement avec des coups et touchez le cadre en haut.',
      note: 'C’est celui avec {setup.cartridge}, {setup.face} et {setup.distance}. Sur un grand écran, chacun a son propre cadre : passez à {setup.discipline}.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Touchez {setup.discipline}, cherchez la vôtre et choisissez-la.',
      note: 'La vôtre n’y est pas ? Créez-la vous-même : {nav.library}, {library.disciplines}.',
      see: 'la distance et la cible de cette discipline.',
    },
    {
      text: 'C’est bien ce que vous avez tiré ? Touchez {setup.useBoth}.',
      note: 'Sinon, choisissez vous-même {setup.face} et {setup.distance}. Choisissez aussi votre {setup.cartridge}. Si vous le souhaitez, indiquez votre arme sous {setup.weapon} : Shotbook la garde sous {nav.library}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Descendez, touchez {group.statistics} et lisez {stat.score}.',
      note: 'Sur un téléphone, touchez d’abord {done}.',
      see: 'le total, et comment il a été compté. La liste sous {shots.title} donne les points de chaque coup.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'Comment compte un impact',
    pictures: [
      {
        name: 'touch',
        caption: '**Au cordon,** dans la plupart des épreuves : la meilleure zone que touche l’impact. Ici 10.',
      },
      { name: 'centre', caption: '**Centre :** la zone où se trouve le centre de l’impact. Ici 9.' },
      { name: 'outward', caption: '**Impact entier :** la meilleure zone autour de tout l’impact. Ici 8.' },
    ],
    points: [
      '**Quelles règles ?** Celles de votre discipline sur cette cible. Sans discipline, celles de l’épreuve dont la distance est la plus proche de la vôtre.',
      '**Quelle taille a l’impact ?** Celle de la jauge de l’épreuve si vous avez choisi une discipline, sinon le diamètre du projectile de votre cartouche. Si l’un des deux est inconnu, Shotbook prend l’autre.',
      '**Plusieurs visuels ?** Chacun a son centre et ses zones. Les coups sur un visuel d’essai et les coups exclus ne comptent ni pour le score ni pour le groupement.',
      '**Un coup hors cible ?** Dans la liste {shots.title}, sous les coups, touchez **+** à la ligne {shots.missed}. Il fait alors partie de vos coups et vaut 0 point.',
      '**Points entiers ou dixièmes ?** Le score se compte comme dans votre discipline, le plus souvent en points entiers. Si la cible permet aussi les dixièmes, leur total est écrit en petit à côté. Si votre discipline compte les dixièmes, vous ne voyez que ce total. Une mouche n’ajoute pas de point.',
      '**Le score de toute une séance ?** Choisissez la {setup.discipline} une seule fois, en haut de la séance : elle vaut pour toutes ses cibles. Dessous, vous voyez le total et le maximum possible, chaque partie, et combien de coups manquent ou sont en trop. Tant que des cibles restent à confirmer, vous voyez le total provisoire et de combien de cibles il vient. Pour une épreuve combinée (Kombi), la partie précision a aussi son propre score.',
    ],
  },
  trouble: [
    '**Shotbook demande s’il faut mesurer à nouveau les coups.** Vous avez choisi une autre cible qu’avant. Si les coups ont été mesurés sur une photo avec les zones de l’ancienne, le score n’est plus juste : touchez {photo.again.action}. Si la photo n’est pas sur cet appareil, prenez-en une nouvelle.',
    '**Votre cible n’est pas dans la liste.** Touchez {setup.face}, puis {face.add}. Saisissez le diamètre du 10, le diamètre ajouté par zone et le diamètre du visuel. Shotbook la garde sur cet appareil et la met dans les fichiers que vous enregistrez.',
    '**Il n’y a pas de score.** Choisissez une cible ou confirmez celle qui est suggérée. Certaines cibles demandent aussi la {setup.distance} ou la {setup.discipline}, indiquée ou confirmée. Des vitesses seules n’ont pas de score.',
    '**La taille de l’impact est inconnue.** Choisissez votre plomb, ou une cartouche avec un diamètre de projectile.',
  ],
}
