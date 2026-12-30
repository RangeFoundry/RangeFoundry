import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Cada impacto tiene su marca en el lugar correcto, y puedes fiarte de los valores.',
  steps: [
    {
      text: 'Usa un blanco nuevo y pon el papel bien plano.',
      note: 'Ponlo sobre una superficie lisa de un solo color y mate, no sobre otro blanco. Detrás no debe haber nada oscuro: se ve a través de los agujeros, y los de la zona negra apenas se distinguen entonces. Shotbook puede tomar por impactos el papel roto, la cinta adhesiva y los trazos de bolígrafo.',
      pictures: [
        { name: 'light', caption: '**✓** se ven bien' },
        { name: 'dark', caption: '**✗** fondo oscuro' },
      ],
    },
    {
      text: 'Haz la foto de frente, con luz uniforme.',
      note: 'Encuadra un solo blanco, entero. En un teléfono, el consejo debajo del contorno te ayuda.',
      pictures: [
        { name: 'good', caption: '**✓** bien' },
        { name: 'cut', caption: '**✗** cortado' },
        { name: 'angle', caption: '**✗** de lado' },
        { name: 'glare', caption: '**✗** reflejo o sombra' },
        { name: 'blur', caption: '**✗** borroso' },
        { name: 'pasters', caption: '**✗** roto, con parches' },
      ],
    },
    {
      text: 'Debajo de la foto, di en qué imágenes hay un impacto.',
      note: 'Shotbook no está seguro de estas marcas, así que aún no cuentan. Con una sola imagen, toca {photo.isHole} o {photo.noneHoles 1}. Con varias, toca primero cada una en la que no haya un impacto y después el botón con la respuesta. Las marcas fuera de las zonas ya están tachadas: tócalas solo si allí hay un impacto. ¿No hay imágenes? Entonces no hay nada que revisar.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Toca cada impacto que no tenga marca.',
      note: 'Shotbook marca los impactos, pero se le escapan algunos, incluso en fotos buenas. Así que repasa tus disparos uno por uno. Deja el dedo sobre un impacto para verlo más grande; así pones una marca nueva, también justo al lado de otra.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Comprueba el tamaño de los impactos.',
      note: 'Shotbook puntúa con el tamaño que lee en la foto o con uno habitual. Solo lo nombra si otro tamaño diera otra puntuación. ¿No es el tuyo? Toca {photo.changeValues} y elige tu {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Cuenta otra vez y toca {photo.addShots 5}.',
      see: 'tus disparos sobre tu foto.',
    },
  ],
  trouble: [
    '**Hay impactos que se tocan.** Pueden compartir una marca o no tener ninguna. Debajo de la foto, toca {photo.oneMissing} y elige el número de disparos. Después toca donde están los otros. Si allí ya hay una marca, toca {photo.markAgain}. Shotbook no puede distinguir muchos disparos en un solo agujero desgarrado: haz una foto entre las series o usa un blanco nuevo.',
    '**Dos disparos han pasado por el mismo agujero.** Toca la marca de ese agujero y después {photo.markAgain}.',
    '**Shotbook ha elegido el blanco equivocado.** Algunos tienen las mismas zonas en otro tamaño. Debajo de la foto, toca {photo.changeValues} junto al blanco y después el blanco al que has tirado. Si los disparos ya están guardados, elígelo en {setup.statistics}: Shotbook pregunta si debe medirlos de nuevo en su foto.',
    '**La primera foto tarda un poco más.** La búsqueda de impactos se carga una vez, unos 1,6 MB: por sí sola, poco después de abrir Shotbook, o con tu primera foto. Después, también puedes usar fotos sin conexión.',
  ],
}
