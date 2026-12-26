import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Cada impacto tiene su marca en el lugar correcto, y puedes fiarte de los valores.',
  steps: [
    {
      text: 'Usa un blanco nuevo y pon el papel plano. La app puede tomar por impactos el papel roto, la cinta y las marcas de bolígrafo.',
    },
    {
      text: 'Haz la foto de frente, con luz uniforme y con un solo blanco entero a la vista. En un teléfono, sigue el consejo debajo del contorno.',
      pictures: [
        { name: 'good', caption: '**✓ Bien**' },
        { name: 'cut', caption: '**✗** cortado' },
        { name: 'angle', caption: '**✗** en ángulo' },
        { name: 'glare', caption: '**✗** reflejo, sombra' },
        { name: 'blur', caption: '**✗** borroso' },
        { name: 'pasters', caption: '**✗** roto, con parches' },
      ],
    },
    {
      text: 'Elige arriba tu {setup.cartridge}. Ahora la app sabe qué tamaño tienen los impactos, y busca de nuevo si eso ayuda. Si sugiere un tamaño, confírmalo solo si es el de tu bala.',
    },
    {
      text: '**A la búsqueda se le escapan impactos, también en fotos buenas.** Repasa tus disparos uno por uno. En {mode.add}, toca cada impacto sin círculo. Deja el dedo encima para verlo más grande.',
      pictures: [{ name: 'missed', caption: 'Un impacto aún no tiene círculo: tócalo.' }],
    },
    {
      text: 'Un círculo discontinuo es dudoso. Tócalo y después {photo.isHole} o {photo.deleteMark}.',
    },
    {
      text: 'Cuenta otra vez y toca {photo.addShots 5}.',
      see: 'tus disparos sobre tu foto.',
    },
  ],
  trouble: [
    '**Los impactos que se tocan** pueden compartir un círculo o no tener ninguno. Toca {photo.scaleAndHoles}, escribe cuántos disparos hay y toca {photo.searchAgain}. Una búsqueda nueva conserva las marcas que has colocado, movido o confirmado.',
    '**Dos disparos por el mismo agujero:** toca el círculo de ese impacto y luego {photo.markAgain}.',
    '**Algunos blancos tienen las mismas zonas en otro tamaño.** Toca {setup.face} y después el blanco al que has tirado. Si los disparos ya están guardados, la app pregunta si debe medirlos de nuevo en su foto.',
    '**La búsqueda de impactos se carga una vez,** unos 0,8 MB: por sí sola, poco después de abrir la app, o con tu primera foto, que entonces tarda un poco más. Después, las fotos funcionan también sin conexión.',
  ],
}
