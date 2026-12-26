import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Vos séances sont dans un fichier, et vous pouvez les transférer sur un autre appareil.',
  steps: [
    {
      text: 'Ouvrez {nav.sessions} et touchez {file.save}. Faites-le après chaque journée au stand.',
      note: 'Vos séances sont seulement dans ce navigateur, sur cet appareil. Il n’y a pas de compte, donc personne d’autre n’en a de copie. Sur un téléphone, vous trouvez {file.save} dans le menu ⋮ à côté du titre.',
      see: 'un fichier dont le nom finit par .shotbook.json.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'Sur un autre appareil, ouvrez Shotbook, touchez {file.open} et choisissez ce fichier.',
      note: '**Un fichier de plusieurs séances remplace celles de l’appareil,** alors enregistrez-les d’abord. Sur un téléphone, si vous avez déjà des séances, {file.open} est aussi dans le menu ⋮.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'Pour une seule séance, touchez ⋮ à côté d’elle, puis {session.saveFile}.',
      note: 'Sur un ordinateur, c’est la flèche ↓ à côté. Avec un fichier d’une seule séance, {file.open} ajoute cette séance à celles de l’autre appareil.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'Sur un iPhone ou un iPad, mettez Shotbook sur l’écran d’accueil.',
      note: '**Safari peut supprimer vos séances si vous n’ouvrez pas Shotbook pendant une semaine.** Il ne le fait pas pour Shotbook sur l’écran d’accueil. Ouvrez Shotbook dans Safari, touchez {install.action} en haut (le téléphone avec une flèche) ou sous {nav.settings}, puis suivez les étapes. Sur l’écran d’accueil, Shotbook est vide au début, alors ouvrez-y votre fichier.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Bon à savoir',
    points: [
      '**Hors connexion ?** Après votre première visite, Shotbook s’ouvre sans connexion. La recherche d’impacts pour les photos se charge une fois : d’elle-même peu après l’ouverture de Shotbook, ou avec votre première photo.',
      '**Pour montrer un résultat à quelqu’un,** ouvrez le groupement, touchez ⋮ en haut, puis {result.picture}.',
      '**Sur papier ou en PDF :** ouvrez une séance, un groupement, une comparaison ou les résultats d’une discipline et touchez {print}. Pour une séance ou un groupement, il peut être dans le menu ⋮. La fenêtre d’impression permet aussi d’enregistrer un PDF. Sur l’écran d’accueil d’un iPhone ou d’un iPad, Shotbook ne peut pas imprimer. Enregistrez-y un fichier, ouvrez-le dans Safari ou sur un ordinateur, et imprimez de là.',
      '**Les photos ne sont pas dans le fichier.** Elles restent sur l’appareil où vous les avez prises.',
      '**Une version plus ancienne de Shotbook** remplace toutes ses séances, même avec un fichier d’une seule séance. Mettez-la d’abord à jour.',
    ],
  },
  trouble: [
    '{save.notSaved} **s’affiche en haut.** Touchez {save.toFile} avant de fermer la page.',
    '**Vous utilisez une fenêtre privée, ou un navigateur qui bloque les données des sites.** Rien n’y est gardé. Enregistrez un fichier avant de la fermer.',
    '**Vous voulez effacer les données du navigateur.** Cela supprime aussi vos séances. Enregistrez d’abord un fichier.',
  ],
}
