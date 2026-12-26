import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Sabes qué valor mirar y hasta qué punto puedes fiarte de él.',
  steps: [
    {
      text: 'Abre una agrupación con disparos, baja y toca {group.statistics}.',
    },
    {
      text: '**Para decir a otros el tamaño de tu agrupación,** lee {stat.extremeSpread}: la distancia entre los dos disparos más alejados. Los demás disparos no influyen en ella.',
      pictures: [{ name: 'spread', caption: 'Cuentan dos disparos.' }],
    },
    {
      text: '**Para juzgar una configuración,** lee {stat.meanRadius}: a qué distancia del centro de la agrupación están tus disparos, de media.',
      pictures: [{ name: 'radius', caption: 'Cuentan todos los disparos.' }],
    },
    {
      text: '{stat.cep} es parecido: más o menos la mitad de los disparos cae a esta distancia del centro o más cerca. La app lo usa para comparar agrupaciones.',
    },
    {
      text: '**Para ver un valor en el blanco,** tócalo en {group.statistics}. En el teléfono, toca antes {overlay.title}.',
    },
    {
      text: '**Para las velocidades,** lee {stat.velocitySd}: cuánto se apartan de su media. Más pequeña significa más regular. {stat.velocityEs} es la más rápida menos la más lenta.',
    },
  ],
  more: {
    title: 'Hasta qué punto fiarse',
    points: [
      '**El número de disparos importa.** Con la misma carabina, las agrupaciones de 10 salen más o menos un cuarto más grandes que las de 5. Di siempre cuántos disparos fueron.',
      '**Pocos disparos, valores aproximados.** Una desviación estándar de 10 con 5 disparos puede significar cualquier cosa entre 6 y 29. Con 20 disparos, entre 8 y 15. La app muestra este intervalo debajo de la desviación.',
    ],
  },
  trouble: [
    '**Sin ángulos:** indica la {setup.distance} arriba en la agrupación o confirma la sugerida.',
    '**Un disparo que no debe contar:** marca {shots.flyer} a su lado. Hazlo solo si sabes qué salió mal.',
  ],
}
