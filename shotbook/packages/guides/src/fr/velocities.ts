import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Les vitesses de votre chronographe sont dans votre groupement, avec leur moyenne et leur écart-type.',
  steps: [
    {
      text: 'Ouvrez votre groupement.',
      note: 'Vous n’en avez pas encore ? Touchez {sessions.withoutPhoto}, puis {session.addGroup}. Sur un téléphone, si vous avez déjà des séances, vous trouvez {sessions.withoutPhoto} dans le menu ⋮.',
    },
    {
      text: 'Descendez, touchez {velocities.title}, puis {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Touchez {import.open} et choisissez le fichier de votre chronographe.',
      note: 'Ou copiez la colonne ou la ligne des vitesses et collez-la sous {import.paste}.',
      see: 'une liste des vitesses, toutes cochées.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Vérifiez l’{import.unit}.',
      note: 'Si aucune n’est choisie, prenez celle que votre chronographe affiche.',
    },
    {
      text: 'Décochez tout ce qui n’était pas un de vos coups.',
      note: 'Comparez ensuite la moyenne avec votre chronographe : vous saurez ainsi que toutes les vitesses sont bien arrivées.',
      see: 'la même moyenne. L’écart-type peut être un peu plus grand, car certains appareils le calculent autrement.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Touchez {import.add 5}.',
      note: 'Votre bouton affiche votre nombre de vitesses.',
      see: 'la liste dans votre groupement, et les valeurs sous {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**Vous avez un fichier de tableur ou un fichier FIT.** Shotbook ne peut pas les lire. Enregistrez le fichier en CSV, ou copiez la colonne.',
    '**Shotbook demande ce que veut dire une virgule.** Choisissez la réponse qui correspond à l’écran de votre chronographe.',
    '**Vous n’avez pas de fichier du tout.** Tapez les vitesses dans le champ sous {velocities.title}, avec une espace entre elles.',
  ],
}
