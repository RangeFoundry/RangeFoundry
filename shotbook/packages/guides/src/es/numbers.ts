import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Sabes qué valor mirar y hasta qué punto puedes fiarte de él.',
  steps: [
    {
      text: 'Abre una agrupación con disparos, baja y toca {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'Para decirle a alguien el tamaño de tu agrupación, lee {stat.extremeSpread}.',
      note: 'Es la distancia entre los dos disparos más alejados. Los demás disparos no influyen en ella.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'Para juzgar una configuración, lee {stat.meanRadius}.',
      note: 'Dice a qué distancia del centro de la agrupación están tus disparos, de media. Así que aquí cuentan todos.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'Para comparar agrupaciones, lee {stat.cep}.',
      note: 'Es parecido: más o menos la mitad de tus disparos cae a esta distancia del centro o más cerca. Shotbook también compara agrupaciones con él.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'Para ver un valor en el blanco, tócalo en {group.statistics}.',
      note: 'En un teléfono, toca antes {overlay.title}.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'Lee {stat.velocitySd} para las velocidades.',
      note: 'Dice cuánto se apartan de su media: cuanto menor, más regulares. {stat.velocityEs} es la más rápida menos la más lenta.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'Hasta qué punto fiarse',
    pictures: [{ name: 'ranges', caption: 'Qué puede haber detrás de una desviación estándar de 10.' }],
    points: [
      '**Pocos disparos dan valores aproximados.** Una desviación estándar de 10 con 5 disparos puede significar cualquier cosa entre 6 y 29. Con 20 disparos, entre 8 y 15. Shotbook muestra este intervalo debajo de la desviación estándar.',
      '**Di siempre cuántos disparos fueron.** Con la misma carabina, las agrupaciones de 10 salen más o menos un cuarto más grandes que las de 5.',
      '**¿Hacia dónde hay que mover los impactos?** A partir de 5 disparos está escrito debajo de {stat.offset}, si has indicado {setup.distance} y punto de puntería, y solo es correcto si la foto está derecha. {sight.chance} quiere decir: haz más disparos antes de ajustar la mira.',
    ],
  },
  trouble: [
    '**No ves ángulos.** Indica la {setup.distance} arriba en la agrupación o confirma la sugerida.',
    '**Un disparo no debe contar.** Marca {shots.flyer} a su lado. Hazlo solo si sabes qué salió mal.',
  ],
}
