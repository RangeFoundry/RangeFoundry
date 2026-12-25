import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Les vitesses de votre chronographe sont dans votre groupement, avec leur moyenne et leur écart-type.',
  steps: [
    {
      text: 'Ouvrez votre groupement. Si vous n’en avez pas encore, touchez {sessions.withoutPhoto}, puis {session.addGroup}. Sur un téléphone avec des séances, le premier est dans le menu ⋮.',
    },
    {
      text: 'Descendez, touchez {velocities.title}, puis {import.action}.',
    },
    {
      text: 'Touchez {import.open} et choisissez le fichier de votre chronographe. Ou copiez la colonne ou la ligne des vitesses et collez-la sous {import.paste}.',
      see: 'une liste des vitesses, toutes cochées.',
    },
    {
      text: 'Si rien n’est choisi sous {import.unit}, choisissez celle que votre chronographe affiche.',
    },
    {
      text: 'Comparez la moyenne avec votre chronographe. Décochez tout ce qui n’était pas un de vos coups.',
      see: 'la même moyenne. L’écart-type peut être un peu plus grand, car certains appareils le calculent autrement.',
    },
    {
      text: 'Touchez {import.add 5}, avec votre propre nombre.',
      see: 'la liste dans votre groupement, et les valeurs sous {group.statistics}.',
    },
  ],
  trouble: [
    '**Une feuille de calcul ou un fichier FIT** ne peut pas être lu. Enregistrez-le en CSV, ou copiez la colonne.',
    '**L’app demande ce que veut dire une virgule :** choisissez la réponse qui correspond à l’écran de votre chronographe.',
    '**Pas de fichier :** tapez les vitesses dans le champ sous {velocities.title}, séparées par une espace.',
  ],
}
