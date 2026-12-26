import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Tus sesiones están en un archivo, y puedes llevarlas a otro dispositivo.',
  steps: [
    {
      text: 'Tus sesiones están en este navegador, en este dispositivo. No hay ninguna cuenta, así que nadie más tiene una copia.',
    },
    {
      text: 'Abre {nav.sessions} y toca {file.save}. En un teléfono está en el menú ⋮ junto al título. Hazlo después de cada día en el campo de tiro.',
      see: 'un archivo cuyo nombre termina en .shotbook.json.',
    },
    {
      text: 'En otro dispositivo, abre Shotbook, toca {file.open} y elige ese archivo. En un teléfono con sesiones, también está en el menú ⋮. **Un archivo con varias sesiones sustituye las del dispositivo,** así que guárdalas antes.',
    },
    {
      text: 'Para una sola sesión, toca ⋮ a su lado y después {session.saveFile}. En un ordenador, es la flecha ↓ a su lado. {file.open} añade un archivo con una sesión a las del otro dispositivo.',
    },
    {
      text: 'En un iPhone o iPad, pon Shotbook en la pantalla de inicio: en Safari, toca «Compartir» y después «Añadir a pantalla de inicio». **Safari puede eliminar tus sesiones si no entras durante una semana.** Con la app de la pantalla de inicio no lo hace. Esa app empieza vacía, así que abre tu archivo en ella.',
    },
  ],
  more: {
    title: 'Bueno saberlo',
    points: [
      '**Sin conexión:** después de tu primera visita, Shotbook se abre sin conexión. La búsqueda de impactos en fotos se carga una vez: por sí sola, poco después de abrir la app, o con tu primera foto.',
      '**Para enseñar un resultado a alguien,** abre la agrupación, toca ⋮ arriba y después {result.picture}.',
      '**Las fotos no están en el archivo.** Se quedan en el dispositivo con el que las hiciste.',
      '**Un Shotbook más antiguo** sustituye todas sus sesiones, también con un archivo de una sola sesión. Actualízalo antes.',
    ],
  },
  trouble: [
    '**Arriba pone** {save.notSaved}**:** toca {save.toFile} antes de cerrar la página.',
    '**Una ventana privada, o un navegador que bloquea los datos de sitios,** no conserva nada. Guarda un archivo antes de cerrarla.',
    '**Borras los datos del navegador:** eso elimina también tus sesiones. Guarda antes un archivo.',
  ],
}
