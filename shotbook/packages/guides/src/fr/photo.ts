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
      text: 'En haut, choisissez votre {setup.cartridge}.',
      note: 'Shotbook connaît alors la taille des impacts, et relance la recherche si c’est utile. S’il suggère une taille, ne la confirmez que si c’est celle de votre projectile.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Avec {mode.add}, touchez chaque impact qui n’a pas de repère.',
      note: 'Shotbook marque les impacts, mais il en oublie, même sur de bonnes photos. Passez donc vos coups en revue un par un. Laissez le doigt sur un impact pour le voir en plus grand ; cela pose toujours un nouveau repère, même à côté d’un autre ou dessus.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Un repère est en pointillé ? Touchez-le et décidez.',
      note: 'Ici, Shotbook n’est pas sûr, donc ce repère ne compte pas encore. Touchez {photo.isHole} ou {photo.deleteMark}.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Comptez encore une fois, puis touchez {photo.addShots 5}.',
      see: 'vos coups sur votre photo.',
    },
  ],
  trouble: [
    '**Des impacts se touchent.** Ils peuvent partager un repère ou n’en avoir aucun. Touchez {photo.howMany} et choisissez le nombre. Touchez ensuite là où sont les autres, même sur un repère. Shotbook ne peut pas distinguer de nombreux coups dans un seul trou déchiré : prenez une photo entre les séries, ou une cible neuve.',
    '**Deux coups sont passés par le même trou.** Touchez le repère de ce trou, puis {photo.markAgain}.',
    '**Shotbook a choisi la mauvaise cible.** Certaines ont les mêmes zones dans une autre taille. Touchez {setup.face}, puis celle sur laquelle vous avez tiré. Si les coups sont déjà enregistrés, Shotbook demande s’il faut les mesurer à nouveau sur leur photo.',
    '**La première photo prend un peu plus de temps.** La recherche d’impacts se charge une fois, environ 0,8 Mo : d’elle-même peu après l’ouverture de Shotbook, ou avec votre première photo. Ensuite, les photos marchent aussi hors connexion.',
  ],
}
