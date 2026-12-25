import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Sai quale valore guardare e quanto puoi fidarti.',
  steps: [
    {
      text: 'Apri una rosata con dei colpi, scorri in basso e tocca {group.statistics}.',
    },
    {
      text: '**Per dire ad altri quanto è grande la tua rosata,** leggi {stat.extremeSpread}: la distanza tra i due colpi più lontani. Tutti gli altri colpi non contano per questo valore.',
      pictures: [{ name: 'spread', caption: 'Contano due colpi.' }],
    },
    {
      text: '**Per giudicare un’impostazione,** leggi {stat.meanRadius}: quanto distano in media i tuoi colpi dal centro della rosata.',
      pictures: [{ name: 'radius', caption: 'Conta ogni colpo.' }],
    },
    {
      text: '{stat.cep} è simile: circa la metà dei colpi cade entro questa distanza dal centro. L’app lo usa per confrontare le rosate.',
    },
    {
      text: '**Per vedere un valore sul bersaglio,** toccalo sotto {group.statistics}. Sul telefono tocca prima {overlay.title}.',
    },
    {
      text: '**Per le velocità,** leggi {stat.velocitySd}: quanto si scostano dalla loro media. Più piccola significa più regolare. {stat.velocityEs} è la più alta meno la più bassa.',
    },
  ],
  more: {
    title: 'Quanto fidarsi',
    points: [
      '**Il numero di colpi conta.** Con la stessa carabina, le rosate da 10 risultano circa un quarto più grandi di quelle da 5. Di’ sempre quanti colpi erano.',
      '**Pochi colpi, valori approssimativi.** Una deviazione standard di 10 su 5 colpi può voler dire qualsiasi cosa tra 6 e 29. Su 20 colpi, tra 8 e 15. L’app mostra questo intervallo sotto la deviazione.',
    ],
  },
  trouble: [
    '**Nessun angolo:** imposta la {setup.distance} in alto nella rosata, o conferma quella suggerita.',
    '**Un colpo che non deve contare:** spunta {shots.flyer} accanto al colpo. Fallo solo se sai che cosa è andato storto.',
  ],
}
