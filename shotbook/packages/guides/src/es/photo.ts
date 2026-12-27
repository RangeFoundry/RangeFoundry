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
      text: 'Elige arriba tu {setup.cartridge}.',
      note: 'Ahora Shotbook sabe qué tamaño tienen los impactos, y busca de nuevo si eso ayuda. Si sugiere un tamaño, confírmalo solo si es el de tu bala.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'En {mode.add}, toca cada impacto que no tenga marca.',
      note: 'Shotbook marca los impactos, pero se le escapan algunos, incluso en fotos buenas. Así que repasa tus disparos uno por uno. Deja el dedo sobre un impacto para verlo más grande; así pones siempre una marca nueva, también junto a otra o encima.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: '¿Hay una marca con línea discontinua? Tócala y decide.',
      note: 'Aquí Shotbook no está seguro, así que la marca aún no cuenta. Toca {photo.isHole} o {photo.deleteMark}.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Cuenta otra vez y toca {photo.addShots 5}.',
      see: 'tus disparos sobre tu foto.',
    },
  ],
  trouble: [
    '**Hay impactos que se tocan.** Pueden compartir una marca o no tener ninguna. Toca {photo.howMany} y elige el número. Después toca donde están los otros, también sobre una marca. Shotbook no puede distinguir muchos disparos en un solo agujero desgarrado: haz una foto entre las series o usa un blanco nuevo.',
    '**Dos disparos han pasado por el mismo agujero.** Toca la marca de ese agujero y después {photo.markAgain}.',
    '**Shotbook ha elegido el blanco equivocado.** Algunos tienen las mismas zonas en otro tamaño. Toca {setup.face} y después el blanco al que has tirado. Si los disparos ya están guardados, Shotbook pregunta si debe medirlos de nuevo en su foto.',
    '**La primera foto tarda un poco más.** La búsqueda de impactos se carga una vez, unos 0,8 MB: por sí sola, poco después de abrir Shotbook, o con tu primera foto. Después, también puedes usar fotos sin conexión.',
  ],
}
