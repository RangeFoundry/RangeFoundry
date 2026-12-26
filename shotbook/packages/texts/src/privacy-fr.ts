import type { PrivacyPolicy } from './privacy.ts'

export const fr: PrivacyPolicy = {
  short:
    '**En bref :** vos séances et vos photos restent sur votre appareil. Il n’y a ni compte, ni cookies, ni publicité, ni statistiques sur ce que vous faites. Quand l’app se charge, notre hébergeur GitHub voit votre adresse IP.',
  scope: 'Cette page concerne Shotbook et la page d’accueil de RangeFoundry.',
  responsible: 'Responsable',
  device: {
    title: 'Ce qui reste sur votre appareil',
    text: [
      '**Vos données :** votre navigateur enregistre sur cet appareil vos séances, vos propres cibles et les photos de vos groupements. Nous ne les recevons pas et ne pouvons pas les voir.',
      '**Vos réglages :** par exemple la langue, les unités et les couleurs, et les messages que vous avez déjà vus.',
      '**L’app elle-même :** ses fichiers et la recherche d’impacts, pour qu’elle fonctionne sans connexion.',
      'Sans cela, l’app ne pourrait pas faire ce pour quoi vous l’ouvrez. C’est pourquoi elle ne demande pas de consentement (en droit allemand : § 25, al. 2, n° 2 TDDDG).',
      'Tout cela reste jusqu’à ce que vous l’effaciez. Vous pouvez effacer vos séances, vos propres cibles et vos photos dans l’app, et le tout en une fois avec les données de site dans votre navigateur. Certains navigateurs effacent aussi ces données d’eux-mêmes après une longue absence.',
    ],
  },
  photos: {
    title: 'Appareil photo et photos',
    text: [
      'L’appareil photo ne s’allume que si vous le voulez, et votre navigateur vous le demande la première fois. L’app analyse vos photos et l’inclinaison de votre téléphone sur votre appareil, pas sur un serveur.',
      'Quand vous enregistrez un fichier ou partagez un résultat en image, c’est vous qui décidez où il va.',
    ],
  },
  hosting: {
    title: 'Quand l’app se charge',
    text: [
      'Shotbook et la page d’accueil sont hébergés sur GitHub Pages. Quand vous les ouvrez, ou quand l’app se met à jour, GitHub reçoit votre adresse IP et les informations techniques habituelles, par exemple l’heure, le fichier demandé et le navigateur. GitHub enregistre l’adresse IP pour des raisons de sécurité. Nous ne voyons pas ces journaux.',
      '**Pourquoi :** sans adresse IP, aucun serveur ne peut répondre. La base juridique est notre intérêt légitime à proposer l’app de façon sûre et fiable (art. 6, par. 1, point f du RGPD).',
      '**Qui les reçoit :** GitHub B.V. aux Pays-Bas, GitHub, Inc. aux États-Unis, des sociétés affiliées comme Microsoft et leurs prestataires.',
      '**États-Unis :** GitHub est certifié selon le cadre de protection des données UE–États-Unis. La Commission européenne a constaté que ce cadre assure une protection adéquate (art. 45 du RGPD). GitHub utilise aussi les clauses contractuelles types de l’UE (art. 46 du RGPD). La déclaration de confidentialité de GitHub contient des liens vers les deux.',
      '**Combien de temps :** GitHub n’indique pas de durée fixe. Il conserve les données aussi longtemps que leur but ou la loi l’exige.',
    ],
  },
  hostPolicy: 'Déclaration de confidentialité de GitHub (en anglais)',
  contact: {
    title: 'Quand vous nous contactez',
    text: [
      'Nous utilisons votre message et vos coordonnées uniquement pour vous répondre. C’est notre intérêt légitime (art. 6, par. 1, point f du RGPD). Notre fournisseur de messagerie nous y aide. Nous effaçons le tout dès que la question est réglée et qu’aucune loi ne nous oblige à le garder.',
    ],
  },
  links: {
    title: 'Liens vers d’autres sites',
    text: [
      'Les liens, par exemple vers GitHub, Discord ou YouTube, ne transmettent rien tant que vous ne les ouvrez pas. Ensuite, les règles de l’autre site s’appliquent.',
    ],
  },
  rights: {
    title: 'Vos droits',
    text: [
      'Vous pouvez demander quelles données nous avons sur vous, les faire corriger ou effacer et faire limiter leur utilisation. Quand la loi le prévoit, vous les recevez aussi dans un format courant (art. 15 à 20 du RGPD). Un e-mail suffit.',
      'Vous pouvez déposer une réclamation auprès d’une autorité de protection des données, par exemple là où vous habitez (art. 77 du RGPD).',
      'Vous n’êtes pas obligé de nous donner des données. Mais sans adresse IP l’app ne peut pas se charger, et sans vos coordonnées nous ne pouvons pas vous répondre. Aucune décision automatisée n’est prise à votre sujet.',
    ],
  },
  objection: {
    title: 'Votre droit d’opposition',
    text: [
      '**Quand nous utilisons des données sur la base d’un intérêt légitime, vous pouvez vous y opposer à tout moment, pour des raisons tenant à votre situation particulière (art. 21 du RGPD).** Un e-mail suffit. Nous arrêtons alors, sauf si des motifs légitimes et impérieux l’emportent ou si nous avons besoin des données pour des droits en justice.',
    ],
  },
  version: 'Version du {date}. La version allemande fait foi.',
}
