import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook suma tus puntos según las reglas de tu disciplina. No es un resultado oficial.',
  steps: [
    {
      text: 'Abre una agrupación con disparos y toca el recuadro de arriba.',
      note: 'Es el que tiene {setup.cartridge}, {setup.face} y {setup.distance}. En una pantalla ancha, cada uno tiene su propio recuadro: sigue con {setup.discipline}.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Toca {setup.discipline}, busca la tuya y elígela.',
      note: '¿No está la tuya? Créala tú: {nav.library}, {library.disciplines}.',
      see: 'la distancia y el blanco de esta disciplina.',
    },
    {
      text: '¿Has tirado así? Toca {setup.useBoth}.',
      note: 'Si no, elige tú el {setup.face} y la {setup.distance}. Elige también tu {setup.cartridge}. Si quieres, indica tu arma en {setup.weapon}: Shotbook la guarda en {nav.library}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Baja, toca {group.statistics} y lee {stat.score}.',
      note: 'En un teléfono, toca antes {done}.',
      see: 'el total y cómo se ha puntuado. En la lista de {shots.title} están los puntos de cada disparo.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'Cómo cuenta un impacto',
    pictures: [
      {
        name: 'touch',
        caption: '**Tocar,** en la mayoría de las pruebas: la mejor zona que toca el impacto. Aquí 10.',
      },
      { name: 'centre', caption: '**Centro:** la zona donde está el centro del impacto. Aquí 9.' },
      { name: 'outward', caption: '**Impacto entero:** la mejor zona que rodea todo el impacto. Aquí 8.' },
    ],
    points: [
      '**¿Qué reglas?** Las de tu disciplina en este blanco. Sin disciplina, las de la prueba con la distancia más cercana a la tuya.',
      '**¿Qué tamaño tiene el impacto?** El del calibre de comprobación de la prueba si has elegido una disciplina; si no, el diámetro de la bala de tu cartucho. Si uno no se conoce, Shotbook toma el otro.',
      '**¿Varias zonas negras?** Cada una tiene su centro y sus zonas. Los disparos en una zona negra de prueba y los excluidos no cuentan ni para la puntuación ni para la agrupación.',
      '**¿Un disparo no ha dado en el blanco?** En la lista {shots.title}, debajo de los disparos, toca **+** en {shots.missed}. Es entonces uno de tus disparos y vale 0 puntos.',
      '**¿Puntos enteros o décimas?** Se cuenta como en tu disciplina, casi siempre en puntos enteros. Si el blanco permite también décimas, la suma con décimas aparece al lado en pequeño. Si tu disciplina cuenta décimas, solo ves esa suma. Una mosca (diez interior) no da puntos adicionales.',
      '**¿La puntuación de toda una sesión?** Elige la {setup.discipline} una vez, arriba en la sesión: vale para todos sus blancos. Debajo ves el total y el máximo posible, cada parte y cuántos disparos faltan o sobran. Mientras queden blancos sin confirmar, ves el total provisional y de cuántos blancos es. En una prueba combinada (Kombi) ves también la parte de precisión como resultado propio.',
    ],
  },
  trouble: [
    '**Shotbook pregunta si debe medir de nuevo los disparos.** Has elegido un blanco distinto al de antes. Si los disparos se midieron en una foto con las zonas del anterior, la puntuación ya no es correcta: toca {photo.again.action}. Si la foto no está en este dispositivo, haz una nueva.',
    '**Tu blanco no está en la lista.** Toca {setup.face} y después {face.add}. Escribe el diámetro del 10, el diámetro añadido por zona y el de la zona negra. Shotbook lo guarda en este dispositivo y lo incluye en los archivos que guardas.',
    '**No hay puntuación.** Elige un blanco o confirma el sugerido. Algunos blancos necesitan también la {setup.distance} o la {setup.discipline}, indicada o confirmada. Las velocidades solas no puntúan.',
    '**No se conoce el tamaño del impacto.** Elige tu balín, o un cartucho con diámetro de bala.',
  ],
}
