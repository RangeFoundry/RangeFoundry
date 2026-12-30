import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Chaque impact a son repère au bon endroit, et vous pouvez vous fier aux valeurs.',
  steps: [
    {
      text: 'Prenez une cible neuve et posez le papier bien à plat.',
      note: 'Posez-la sur une surface unie et mate, pas sur une autre cible. Il ne doit rien y avoir de sombre derrière : on le voit à travers les trous, et ceux du visuel noir se distinguent alors à peine. Shotbook peut prendre du papier déchiré, du ruban adhésif ou des traits de stylo pour des impacts.',
      pictures: [
        { name: 'light', caption: '**✓** bien visibles' },
        { name: 'dark', caption: '**✗** fond sombre' },
      ],
    },
    {
      text: 'Prenez la photo bien de face, sous une lumière uniforme.',
      note: 'Cadrez une seule cible, en entier. Sur un téléphone, le conseil sous le contour vous aide.',
      pictures: [
        { name: 'good', caption: '**✓** bien' },
        { name: 'cut', caption: '**✗** coupée' },
        { name: 'angle', caption: '**✗** en biais' },
        { name: 'glare', caption: '**✗** reflet ou ombre' },
        { name: 'blur', caption: '**✗** floue' },
        { name: 'pasters', caption: '**✗** déchirée, avec pastilles' },
      ],
    },
    {
      text: 'Sous la photo, dites quelles images montrent un impact.',
      note: 'Shotbook n’est pas sûr de ces repères, donc ils ne comptent pas encore. Pour une seule image, touchez {photo.isHole} ou {photo.noneHoles 1}. S’il y en a plusieurs, touchez d’abord chacune qui ne montre pas d’impact, puis le bouton avec la réponse. Les repères hors des zones sont déjà barrés : ne les touchez que s’il y a là un impact. Pas d’images ? Alors il n’y a rien à vérifier.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Touchez chaque impact qui n’a pas de repère.',
      note: 'Shotbook marque les impacts, mais il en oublie, même sur de bonnes photos. Passez donc vos coups en revue un par un. Laissez le doigt sur un impact pour le voir en plus grand ; cela pose un nouveau repère, même tout près d’un autre.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Vérifiez la taille des impacts.',
      note: 'Shotbook compte avec la taille qu’il lit sur la photo, ou avec une taille courante. Il ne la nomme que si une autre donnait un autre score. Ce n’est pas la vôtre ? Touchez {photo.changeValues} et choisissez votre {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Comptez encore une fois, puis touchez {photo.addShots 5}.',
      see: 'vos coups sur votre photo.',
    },
  ],
  trouble: [
    '**Des impacts se touchent.** Ils peuvent partager un repère ou n’en avoir aucun. Sous la photo, touchez {photo.oneMissing} et choisissez le nombre de coups. Touchez ensuite là où sont les autres. S’il y a déjà un repère, touchez {photo.markAgain}. Shotbook ne peut pas distinguer de nombreux coups dans un seul trou déchiré : prenez une photo entre les séries, ou une cible neuve.',
    '**Deux coups sont passés par le même trou.** Touchez le repère de ce trou, puis {photo.markAgain}.',
    '**Shotbook a choisi la mauvaise cible.** Certaines ont les mêmes zones dans une autre taille. Sous la photo, touchez {photo.changeValues} à côté de la cible, puis celle sur laquelle vous avez tiré. Si les coups sont déjà enregistrés, choisissez-la sous {setup.statistics} : Shotbook demande s’il faut les mesurer à nouveau sur leur photo.',
    '**La première photo prend un peu plus de temps.** La recherche d’impacts se charge une fois, environ 1,6 Mo : d’elle-même peu après l’ouverture de Shotbook, ou avec votre première photo. Ensuite, les photos marchent aussi hors connexion.',
  ],
}
