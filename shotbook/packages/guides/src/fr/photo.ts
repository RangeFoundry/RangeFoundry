import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Chaque impact a son repère au bon endroit, et vous pouvez vous fier aux valeurs.',
  steps: [
    {
      text: 'Prenez une cible neuve et posez le papier à plat. L’app peut prendre pour des impacts le papier déchiré, le ruban et les traits de stylo.',
    },
    {
      text: 'Prenez la photo bien de face, avec une lumière égale et une seule cible, visible en entier. Sur un téléphone, suivez le conseil sous le contour.',
      pictures: [
        { name: 'good', caption: '**✓ Bien**' },
        { name: 'cut', caption: '**✗** coupée' },
        { name: 'angle', caption: '**✗** en biais' },
        { name: 'glare', caption: '**✗** reflet, ombre' },
        { name: 'blur', caption: '**✗** floue' },
        { name: 'pasters', caption: '**✗** déchirée, recollée' },
      ],
    },
    {
      text: 'En haut, choisissez votre {setup.cartridge}. L’app connaît alors la taille des impacts, et cherche de nouveau si cela aide. Si elle suggère une taille, ne la confirmez que si c’est celle de votre balle.',
    },
    {
      text: '**La recherche manque des impacts, même sur de bonnes photos.** Passez vos coups en revue un par un. Avec {mode.add}, touchez chaque impact sans cercle. Laissez le doigt dessus pour le voir en plus grand.',
      pictures: [{ name: 'missed', caption: 'Un impact n’a pas encore de cercle : touchez-le.' }],
    },
    {
      text: 'Un cercle en pointillé est incertain. Touchez-le, puis {photo.isHole} ou {photo.deleteMark}.',
    },
    {
      text: 'Comptez encore une fois, puis touchez {photo.addShots 5}.',
      see: 'vos coups sur votre photo.',
    },
  ],
  trouble: [
    '**Des impacts qui se touchent** peuvent partager un cercle ou n’en avoir aucun. Touchez {photo.scaleAndHoles}, saisissez le nombre de coups et touchez {photo.searchAgain}. Une nouvelle recherche garde les repères que vous avez placés, déplacés ou confirmés.',
    '**Deux coups dans le même trou :** touchez le cercle de cet impact, puis {photo.markAgain}.',
    '**Certaines cibles ont les mêmes zones dans une autre taille.** Touchez {setup.face}, puis celle sur laquelle vous avez tiré. Si les coups sont déjà enregistrés, l’app demande s’il faut les mesurer de nouveau sur leur photo.',
    '**La recherche d’impacts se charge une fois,** environ 0,8 Mo : d’elle-même peu après l’ouverture de l’app, ou avec votre première photo, qui est alors un peu plus longue. Ensuite, les photos marchent aussi hors connexion.',
  ],
}
