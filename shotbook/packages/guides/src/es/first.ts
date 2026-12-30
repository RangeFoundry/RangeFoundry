import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Fotografía tu blanco de papel, revisa las marcas y ya sabes el tamaño de tu agrupación.',
  steps: [
    {
      text: 'Abre {nav.sessions} y toca {camera.take}.',
      note: '¿Ya tienes una foto o estás en un ordenador? Toca {photo.choose}. La primera vez, Shotbook explica para qué usa la cámara: toca {continue} y después da permiso. ¿No tienes un blanco a mano? En la primera pantalla, aún vacía, toca {example.try}.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Encaja el blanco entero en el contorno y toca el botón redondo.',
      note: 'Sostén el teléfono recto delante del blanco. De lado, las medidas pueden salir mal.',
      see: 'tu foto, con una marca en cada impacto que Shotbook ha encontrado.',
      pictures: [
        { name: 'camera', caption: '**✓** blanco entero, de frente' },
        { name: 'cut', caption: '**✗** cortado' },
        { name: 'angle', caption: '**✗** de lado' },
      ],
    },
    {
      text: 'Debajo de la foto, di en qué imágenes hay un impacto.',
      note: 'Shotbook no está seguro de estas marcas, así que aún no cuentan. Con una sola imagen, toca {photo.isHole} o {photo.noneHoles 1}. Con varias, toca primero cada una en la que no haya un impacto y después el botón con la respuesta. Las marcas fuera de las zonas ya están tachadas: tócalas solo si allí hay un impacto. ¿No hay imágenes? Entonces no hay nada que revisar.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Toca cada impacto que no tenga marca.',
      note: 'Shotbook marca los impactos, pero se le escapan algunos. Así que ten el papel a tu lado, repasa tus disparos uno por uno y añade los que falten.',
      see: 'tantas marcas como disparos has hecho.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Debajo de la foto, comprueba qué blanco está elegido.',
      note: '¿No es el blanco al que has tirado? Toca {photo.changeValues} y después el tuyo. El tamaño de tu agrupación depende de eso.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Toca {photo.addShots 5}.',
      note: 'En tu botón aparece tu propio número. Encima están tu puntuación y el tamaño de tu agrupación. La distancia y el cartucho puedes indicarlos más tarde. Al guardar confirmas el blanco y los demás valores que aparecen ahí. ¿Hay algo mal? Toca {photo.changeValues}.',
      see: 'tu agrupación, con el valor o el número en cada disparo.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Lee {stat.extremeSpread} arriba.',
      note: 'Ese es el tamaño de tu agrupación: la distancia entre los dos disparos más alejados, de centro a centro.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Conviene saberlo',
    points: [
      '**En un ordenador** también puedes soltar la foto en la página.',
      '**¿Varias fotos?** Elígelas juntas. Cada una se convierte en una agrupación propia, en la sesión del día en que se hizo. Lo que vale para todas lo indicas una vez. Las imágenes pequeñas de arriba llevan a cada foto. Después de la última ves la sesión. En {session.open} está lo que falta por confirmar: un toque lo aplica a todos los blancos. ¿Solo falta el cartucho y ya hay puntuación? Entonces {score.chooseCartridge} está junto a la puntuación. ¿Ya has tirado a ese mismo blanco? Entonces {session.useThese} toma lo que usaste la última vez.',
    ],
  },
  trouble: [
    '**Hay una marca, pero ningún impacto.** Toca la marca y después {photo.deleteMark}.',
    '**No se ha encontrado ningún blanco.** Toca {setup.face}, elige el tuyo y toca {scale.fitFace}.',
    '**Tu blanco no encaja o no está en la lista.** Usa {scale.twoPoints}: toca los dos extremos de una distancia que conozcas, como un borde del papel, y después tu punto de puntería. Escribe la distancia y toca {scale.use}.',
    '**No tienes ninguna foto.** Toca {sessions.withoutPhoto} y después el lugar de cada disparo. En un teléfono, si ya tienes sesiones, {sessions.withoutPhoto} está en el menú ⋮.',
  ],
}
