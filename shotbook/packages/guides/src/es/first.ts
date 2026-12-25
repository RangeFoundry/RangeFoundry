import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Una foto de tu blanco de papel te da el tamaño de tu agrupación.',
  steps: [
    {
      text: 'Abre {nav.sessions} y toca {camera.take} o {photo.choose}. La primera vez, la app explica la cámara: toca {continue} y después permítela. En un ordenador, elige un archivo de foto o suéltalo en la página. Si eliges varias fotos, cada una se convierte en una agrupación, en la sesión del día en que se hizo.',
    },
    {
      text: 'Sostén el teléfono recto delante del blanco. Encaja el blanco entero en el contorno y toca el botón redondo.',
      see: 'tu foto, con un círculo alrededor de cada impacto que la app ha encontrado.',
    },
    {
      text: 'Compara la foto con tu papel. **A la búsqueda se le escapan impactos.** Toca cada impacto sin círculo. Un círculo discontinuo con un signo de interrogación aún no cuenta: tócalo y después {photo.isHole} o {photo.deleteMark}.',
      see: 'tantas marcas como disparos has hecho.',
    },
    {
      text: 'Mira qué pone en {setup.face}. Si no es el blanco al que has tirado, tócalo y elige el tuyo. El tamaño de la agrupación depende de eso.',
    },
    {
      text: 'Toca {photo.addShots 5}, con tu propio número. Si la app pregunta por el blanco o la escala, compruébalo y di que sí.',
      see: 'tu agrupación, con un número junto a cada disparo.',
    },
    {
      text: 'Lee arriba {stat.extremeSpread}. Ese es el tamaño de tu agrupación: la distancia entre los dos disparos más alejados, de centro a centro.',
    },
  ],
  trouble: [
    '**Un círculo donde no hay impacto:** elige {delete} y toca el círculo.',
    '**No se encuentra el blanco:** toca {setup.face}, elige el tuyo y toca {scale.fitFace}. O usa {scale.twoPoints}: toca los dos extremos de una distancia que conozcas, como un borde del papel, y después tu punto de puntería. Escribe la distancia y toca {scale.use}.',
    '**Sin foto:** toca {sessions.withoutPhoto} y {session.addGroup}, y después el lugar de cada disparo. En un teléfono con sesiones, el primero está en el menú ⋮.',
  ],
}
