import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Sabrás si una configuración es mejor o si puede ser suerte.',
  steps: [
    {
      text: 'Tira una agrupación con cada configuración, a la misma distancia y con el mismo número de disparos. Haz al menos 15 con cada una, mejor 20, y 35 si también mides velocidades.',
    },
    {
      text: 'En la sesión o la agrupación, en {session.notes}, escribe qué has cambiado o toca una nota, por ejemplo {note.newScope}. Así más tarde aún sabrás a qué se debe la diferencia.',
    },
    {
      text: 'Indica la {setup.distance} arriba en las dos agrupaciones. Sin ella, la app no puede comparar los tamaños.',
    },
    {
      text: 'Abre {nav.compare}, toca {compare.add} y marca las dos agrupaciones. La primera será A. En un teléfono, toca {nav.compare} debajo de la lista. La app también propone parejas: toca una para compararla enseguida.',
      see: 'una frase con la respuesta y una tabla debajo.',
    },
    {
      text: 'Lee la frase. Nombra los valores que se diferencian, o dice que no se ve diferencia o que hay muy pocos disparos para saberlo. Si una línea debajo nombra un solo disparo muy alejado, míralo primero. En la imagen lleva un círculo alrededor.',
    },
    {
      text: 'Busca en la tabla valores con fondo de color. **Ese fondo significa que la diferencia es mayor de lo que casi siempre sería por azar.** La app comprueba {stat.cep}, {stat.velocitySd} y {stat.velocityMean}. Los demás nunca llevan fondo.',
    },
  ],
  more: {
    title: '¿Cuántos disparos hacen falta?',
    points: [
      '**El azar pesa mucho.** Haz dos veces 5 disparos con la misma carabina. En más o menos la mitad de los intentos, una agrupación es al menos 1,3 veces tan grande como la otra.',
      '**Una configuración dispersa el doble:** con 5 disparos cada una, la app lo muestra en unos 3 de cada 10 intentos, con 10 en 7, con 20 casi siempre.',
      '**Una vez y media:** con 5 disparos cada una en 1 de cada 10 intentos, más o menos, con 10 en 3, con 20 en más de la mitad. Con velocidades hacen falta algunos más.',
    ],
  },
  trouble: [
    '**Muy pocos disparos:** sigue tirando con las dos. Varias agrupaciones cuentan juntas si cada configuración tiene su propia sesión: elige {nav.sessions} encima de la lista.',
    '**Un tamaño no se compara:** la distancia de una agrupación falta o es solo una sugerencia. Indícala o confírmala arriba en esa agrupación. Encima de la tabla, la app dice cuál es.',
    '**Nada tiene fondo de color:** aun así puede haber una diferencia pequeña. Más disparos pueden mostrarla.',
  ],
}
