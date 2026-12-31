import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Sabrás si una configuración es mejor o si la diferencia puede deberse al azar.',
  steps: [
    {
      text: 'Tira una agrupación con cada configuración.',
      note: 'Tira con las dos el mismo día y alternando: cinco con A, cinco con B, y vuelta a empezar; si salen varias agrupaciones, cada configuración lleva su propia sesión. Mantén la misma distancia y el mismo número de disparos. Haz al menos 15 con cada una, mejor 20, y 35 si también mides velocidades. Con menos, el azar puede ocultar la diferencia.',
    },
    {
      text: 'Escribe qué has cambiado en {session.notes}.',
      note: 'Escríbelo tú o toca una sugerencia, por ejemplo {note.newScope}. Así más tarde aún sabrás a qué se debe la diferencia. Encontrarás la nota en la sesión y en cada una de sus agrupaciones.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Indica la {setup.distance} en las dos agrupaciones.',
      note: 'Sin ella, Shotbook no puede comparar sus tamaños.',
    },
    {
      text: 'Abre {nav.stats}, toca {compare.this}, después {compare.add} y marca las dos agrupaciones.',
      note: 'La más antigua será A. Toca después {compare.this} debajo de la lista. Shotbook también propone parejas: toca una y verás enseguida la comparación.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Lee la frase con la respuesta.',
      note: 'Nombra los valores que se diferencian. O dice que no se ve diferencia, o que hay muy pocos disparos para saberlo. Si una línea debajo nombra un solo disparo muy alejado, míralo primero. En la imagen lleva un círculo alrededor.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Busca en la tabla los valores sombreados.',
      note: '**Sombreado significa: la diferencia es mayor de lo que suele causar el azar.** Shotbook comprueba {stat.cep}, {stat.velocitySd} y {stat.velocityMean}. Los demás nunca aparecen sombreados.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: '¿Cuántos disparos hacen falta?',
    pictures: [
      { name: 'tries', caption: 'En cuántos de cada 10 intentos muestra Shotbook que una configuración dispersa más.' },
    ],
    points: [
      '**El azar pesa mucho.** Tira dos agrupaciones de 5 disparos con la misma carabina. Más o menos en la mitad de los intentos, una mide al menos 1,3 veces lo que la otra.',
      '**¿Una configuración dispersa el doble?** Con 5 disparos cada una, Shotbook lo muestra en unos 3 de cada 10 intentos; con 10, en 7; con 20, casi siempre.',
      '**¿Dispersa 1,5 veces lo que la otra?** Con 5 disparos cada una, más o menos en 1 de cada 10 intentos; con 10, en 3; con 20, en más de la mitad. Si también hay velocidades, hacen falta algunos disparos más.',
    ],
  },
  trouble: [
    '**Hay muy pocos disparos para saberlo.** Sigue tirando con las dos. Varias agrupaciones cuentan juntas si cada configuración tiene su propia sesión: elige {nav.sessions} encima de la lista.',
    '**Un tamaño no se compara.** La distancia de una agrupación falta o es solo una sugerencia. Indícala o confírmala en esa agrupación. Encima de la tabla, Shotbook dice cuál es.',
    '**No hay nada sombreado.** Aun así puede haber una diferencia pequeña. Más disparos pueden mostrarla.',
  ],
}
