import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Tus sesiones están en un archivo, y puedes llevarlas a otro dispositivo.',
  steps: [
    {
      text: 'Abre {nav.sessions} y toca {file.save}. Hazlo después de cada día en el campo de tiro.',
      note: 'Tus sesiones están solo en este navegador, en este dispositivo. No hay ninguna cuenta, así que nadie más tiene una copia. En un teléfono, {file.save} está en el menú ⋮ junto al título.',
      see: 'un archivo cuyo nombre termina en .shotbook.json.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'En otro dispositivo, abre Shotbook, toca {file.open} y elige ese archivo.',
      note: '**Un archivo con varias sesiones sustituye las del dispositivo,** así que guárdalas antes. En un teléfono, si ya tienes sesiones, {file.open} también está en el menú ⋮.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'Para una sola sesión, toca ⋮ a su lado y después {session.saveFile}.',
      note: 'En un ordenador, es la flecha ↓ a su lado. Si el archivo tiene una sola sesión, {file.open} la añade a las del otro dispositivo.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'En un iPhone o iPad, pon Shotbook en la pantalla de inicio.',
      note: '**Safari puede eliminar tus sesiones si no entras en Shotbook durante una semana.** Con Shotbook en la pantalla de inicio no lo hace. Abre Shotbook en Safari, toca {install.action} arriba (el teléfono con una flecha) o en {nav.settings} y sigue los pasos. En la pantalla de inicio, Shotbook empieza vacío, así que abre en él tu archivo.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Conviene saberlo',
    points: [
      '**¿Sin conexión?** Después de tu primera visita, Shotbook se abre sin conexión. La búsqueda de impactos en fotos se carga una vez: por sí sola, poco después de abrir Shotbook, o con tu primera foto.',
      '**Para enseñar un resultado a alguien,** abre la agrupación, toca ⋮ arriba y después {result.picture}.',
      '**En papel o en PDF:** abre una sesión, una agrupación, una comparación o los resultados de una disciplina y toca {print}. En una sesión o una agrupación puede estar en el menú ⋮. En la ventana de impresión también puedes guardar un PDF. Shotbook en la pantalla de inicio de un iPhone o iPad no puede imprimir. Guarda ahí un archivo, ábrelo en Safari o en un ordenador e imprime desde ahí.',
      '**Las fotos no están en el archivo.** Se quedan en el dispositivo con el que las hiciste.',
      '**Un Shotbook más antiguo** sustituye todas sus sesiones, incluso con un archivo de una sola sesión. Actualízalo antes.',
    ],
  },
  trouble: [
    '{save.notSaved} **aparece arriba.** Toca {save.toFile} antes de cerrar la página.',
    '**Usas una ventana privada, o un navegador que bloquea los datos de sitios.** Ahí no se conserva nada. Guarda un archivo antes de cerrarla.',
    '**Quieres borrar los datos del navegador.** Eso elimina también tus sesiones. Guarda antes un archivo.',
  ],
}
