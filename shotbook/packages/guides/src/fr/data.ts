import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Vos séances sont dans un fichier, et vous pouvez les emporter sur un autre appareil.',
  steps: [
    {
      text: 'Vos séances sont dans ce navigateur, sur cet appareil. Il n’y a pas de compte, donc personne d’autre n’en a une copie.',
    },
    {
      text: 'Ouvrez {nav.sessions} et touchez {file.save}. Sur un téléphone, c’est dans le menu ⋮ à côté du titre. Faites-le après chaque journée au stand.',
      see: 'un fichier dont le nom finit par .shotbook.json.',
    },
    {
      text: 'Sur un autre appareil, ouvrez Shotbook, touchez {file.open} et choisissez ce fichier. Sur un téléphone qui a déjà des séances, c’est aussi dans le menu ⋮. **Un fichier de plusieurs séances remplace celles de l’appareil,** alors enregistrez-les d’abord.',
    },
    {
      text: 'Pour une seule séance, touchez ⋮ à côté d’elle, puis {session.saveFile}. Sur un ordinateur, c’est la flèche ↓ à côté. {file.open} ajoute un fichier d’une séance à celles de l’autre appareil.',
    },
    {
      text: 'Sur un iPhone ou un iPad, mettez Shotbook sur l’écran d’accueil : dans Safari, touchez « Partager », puis « Sur l’écran d’accueil ». **Safari peut supprimer vos séances si vous ne venez pas pendant une semaine.** Il ne le fait pas pour l’app de l’écran d’accueil. Celle-ci est vide au début, alors ouvrez-y votre fichier.',
    },
  ],
  more: {
    title: 'Bon à savoir',
    points: [
      '**Hors connexion :** après votre première visite, Shotbook s’ouvre sans connexion. La recherche d’impacts pour les photos se charge une fois : d’elle-même peu après l’ouverture de l’app, ou avec votre première photo.',
      '**Pour montrer un résultat,** ouvrez le groupement, touchez ⋮ en haut, puis {result.picture}.',
      '**Les photos ne sont pas dans le fichier.** Elles restent sur l’appareil qui les a prises.',
      '**Un Shotbook plus ancien** remplace toutes ses séances, même avec un fichier d’une seule séance. Mettez-le d’abord à jour.',
    ],
  },
  trouble: [
    '{save.notSaved} **s’affiche en haut :** touchez {save.toFile} avant de fermer la page.',
    '**Une fenêtre privée, ou un navigateur qui bloque les données des sites,** ne garde rien. Enregistrez un fichier avant de la fermer.',
    '**Vous effacez les données du navigateur :** cela supprime aussi vos séances. Enregistrez d’abord un fichier.',
  ],
}
