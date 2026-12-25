import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook suma tus puntos según las reglas de tu disciplina. No es un resultado oficial.',
  steps: [
    {
      text: 'Abre una agrupación con disparos. Arriba, toca el recuadro con {setup.cartridge}, {setup.face} y {setup.distance}.',
    },
    {
      text: 'Toca {setup.discipline}, busca la tuya y elígela.',
      see: 'la distancia y el blanco de esta disciplina.',
    },
    {
      text: 'Si has tirado así, toca {setup.useBoth}. Si no, elige tú {setup.face} y {setup.distance}. Elige también tu {setup.cartridge}.',
    },
    {
      text: 'En un teléfono, toca {done}. Baja, toca {group.statistics} y lee {stat.score}.',
      see: 'el total y cómo se ha puntuado. En la lista {shots.title} están los puntos de cada disparo.',
    },
  ],
  more: {
    title: 'Cómo cuenta un impacto',
    pictures: [
      { name: 'touch', caption: '**Tocar,** casi siempre: la mejor zona que toca el impacto. Aquí 10.' },
      { name: 'centre', caption: '**Centro:** la zona donde está el centro del impacto. Aquí 9.' },
      { name: 'outward', caption: '**Hacia fuera:** la mejor zona alrededor de todo el impacto. Aquí 8.' },
    ],
    points: [
      '**Las reglas** son las de tu disciplina en este blanco. Sin disciplina, son las de la prueba con la distancia más cercana.',
      '**El tamaño del impacto** es el calibrador de la prueba si has elegido una disciplina; si no, el diámetro de la bala de tu cartucho. Si uno no se conoce, la app toma el otro.',
      '**Varias zonas negras:** cada una tiene su centro y sus zonas. Los disparos en una zona de prueba y los excluidos no cuentan ni para la puntuación ni para la agrupación.',
      '**Puntos enteros o décimas:** se cuenta como en tu disciplina, casi siempre en puntos enteros. Si cuentan los puntos enteros y el blanco permite décimas, la suma en décimas aparece al lado en pequeño. Si tu disciplina cuenta décimas, solo aparece esa suma. Una mosca (diez interior) no suma puntos.',
    ],
  },
  trouble: [
    '**Tu blanco no está en la lista:** toca {setup.face} y luego {face.add}. Escribe el diámetro del 10, el intervalo y la zona negra. La aplicación lo guarda en este dispositivo y lo incluye en los archivos que guardas.',
    '**Sin puntuación:** elige un blanco o confirma el sugerido. Algunos blancos necesitan también la {setup.distance} o la {setup.discipline}, indicada o confirmada. Las velocidades solas no puntúan.',
    '**No se conoce el tamaño del impacto:** elige tu balín, o un cartucho con diámetro de bala.',
  ],
}
