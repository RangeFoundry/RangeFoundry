import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Las velocidades de tu cronógrafo están en tu agrupación, con su media y su desviación estándar.',
  steps: [
    {
      text: 'Abre tu agrupación.',
      note: '¿Aún no tienes ninguna? Toca {sessions.withoutPhoto} y después {session.addGroup}. En un teléfono, si ya tienes sesiones, {sessions.withoutPhoto} está en el menú ⋮.',
    },
    {
      text: 'Baja, toca {velocities.title} y después {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Toca {import.open} y elige el archivo de tu cronógrafo.',
      note: 'O copia la columna o la fila de las velocidades y pégala debajo de {import.paste}.',
      see: 'una lista de las velocidades, cada una con su casilla marcada.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Comprueba la {import.unit}.',
      note: 'Si no hay ninguna elegida, elige la que muestra tu cronógrafo.',
    },
    {
      text: 'Desmarca todo lo que no haya sido un disparo tuyo.',
      note: 'Después compara la media con tu cronógrafo. Así sabes que todas las velocidades han llegado bien.',
      see: 'la misma media. La desviación estándar puede ser algo mayor, porque algunos aparatos la calculan de otra forma.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Toca {import.add 5}.',
      note: 'En tu botón aparece tu propio número.',
      see: 'la lista en tu agrupación y los valores en {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**Tienes una hoja de cálculo o un archivo FIT.** Shotbook no puede leerlos. Guarda el archivo como CSV o copia la columna.',
    '**Shotbook pregunta qué significa una coma.** Elige la respuesta que coincida con lo que muestra tu cronógrafo.',
    '**No tienes ningún archivo.** Escribe las velocidades en el campo debajo de {velocities.title}, con un espacio entre ellas.',
  ],
}
