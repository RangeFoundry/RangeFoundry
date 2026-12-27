import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Sai quale valore guardare e quanto puoi fidartene.',
  steps: [
    {
      text: 'Apri una rosata con dei colpi, scorri in basso e tocca {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'Per dire ad altri quanto è grande la tua rosata, leggi {stat.extremeSpread}.',
      note: 'È la distanza tra i due colpi più lontani tra loro. Gli altri colpi non contano per questo valore.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'Per giudicare un’impostazione, leggi {stat.meanRadius}.',
      note: 'Dice quanto distano in media i tuoi colpi dal centro della rosata. Qui conta quindi ogni colpo.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'Per confrontare le rosate, leggi {stat.cep}.',
      note: 'È simile: circa la metà dei tuoi colpi cade entro questa distanza dal centro. Anche Shotbook confronta le rosate con questo valore.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'Per vedere un valore sul bersaglio, toccalo sotto {group.statistics}.',
      note: 'Sul telefono, tocca prima {overlay.title}.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'Leggi {stat.velocitySd} per le velocità.',
      note: 'Dice quanto si scostano dalla loro media: più è piccola, più sono regolari. {stat.velocityEs} è la differenza tra la più alta e la più bassa.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'Quanto fidarsi',
    pictures: [{ name: 'ranges', caption: 'Che cosa può voler dire una deviazione standard di 10.' }],
    points: [
      '**Pochi colpi danno valori approssimativi.** Una deviazione standard di 10 su 5 colpi può voler dire qualsiasi cosa tra 6 e 29. Su 20 colpi, tra 8 e 15. Shotbook mostra questo intervallo sotto la deviazione standard.',
      '**Di’ sempre quanti colpi erano.** Con la stessa carabina, le rosate da 10 risultano circa un quarto più grandi di quelle da 5.',
      '**Da che parte vanno spostati i colpi?** Da 5 colpi in su è scritto sotto {stat.offset}, se {setup.distance} e punto mirato sono indicati, ed è giusto solo se la foto è dritta. {sight.chance} vuol dire: spara di più prima di regolare le mire.',
    ],
  },
  trouble: [
    '**Non vedi nessun angolo.** Imposta la {setup.distance} in alto nella rosata, o conferma quella suggerita.',
    '**Un colpo non deve contare.** Spunta {shots.flyer} accanto al colpo. Fallo solo se sai che cosa è andato storto.',
  ],
}
