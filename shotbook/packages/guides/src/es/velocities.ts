import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Las velocidades de tu cronógrafo están en tu agrupación, con su media y su desviación estándar.',
  steps: [
    {
      text: 'Abre tu agrupación. Si aún no tienes ninguna, toca {sessions.withoutPhoto} y después {session.addGroup}. En un teléfono con sesiones, el primero está en el menú ⋮.',
    },
    {
      text: 'Baja, toca {velocities.title} y luego {import.action}.',
    },
    {
      text: 'Toca {import.open} y elige el archivo de tu cronógrafo. O copia la columna o la fila de las velocidades y pégala debajo de {import.paste}.',
      see: 'una lista de las velocidades, cada una con su casilla marcada.',
    },
    {
      text: 'Si en {import.unit} no hay nada elegido, elige la que muestra tu cronógrafo.',
    },
    {
      text: 'Compara la media con tu cronógrafo. Desmarca todo lo que no haya sido un disparo tuyo.',
      see: 'la misma media. La desviación estándar puede ser algo mayor, porque algunos aparatos la calculan de otra forma.',
    },
    {
      text: 'Toca {import.add 5}, con tu propio número.',
      see: 'la lista en tu agrupación y los valores en {group.statistics}.',
    },
  ],
  trouble: [
    '**Una hoja de cálculo o un archivo FIT** no se pueden leer. Guárdalos como CSV o copia la columna.',
    '**La app pregunta qué significa una coma:** elige la respuesta que coincide con la pantalla de tu cronógrafo.',
    '**Sin archivo:** escribe las velocidades en el campo debajo de {velocities.title}, con un espacio entre ellas.',
  ],
}
