import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Die Geschwindigkeiten vom Chronographen stehen in deiner Gruppe, mit Mittelwert und SD.',
  steps: [
    {
      text: 'Öffne deine Gruppe.',
      note: 'Noch keine da? Tippe auf {sessions.withoutPhoto}, dann auf {session.addGroup}. Hast du auf dem Telefon schon Sitzungen, findest du {sessions.withoutPhoto} im Menü ⋮.',
    },
    {
      text: 'Scroll nach unten, tippe auf {velocities.title} und dann auf {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Tippe auf {import.open} und wähle die Datei deines Chronographen.',
      note: 'Oder kopiere die Spalte oder die Zeile mit den Geschwindigkeiten und füge sie unter {import.paste} ein.',
      see: 'eine Liste der Geschwindigkeiten, jede mit einem Haken.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Sieh nach, ob die {import.unit} stimmt.',
      note: 'Ist keine gewählt, nimm die, die dein Chronograph anzeigt.',
    },
    {
      text: 'Nimm den Haken bei allem weg, was nicht dein Schuss war.',
      note: 'Vergleiche dann den Mittelwert mit deinem Chronographen. So weißt du, dass alle Geschwindigkeiten richtig angekommen sind.',
      see: 'den gleichen Mittelwert. Die SD kann etwas größer sein, weil manche Geräte sie anders berechnen.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Tippe auf {import.add 5}.',
      note: 'Auf deinem Knopf steht die Zahl deiner Geschwindigkeiten.',
      see: 'die Liste in deiner Gruppe und die Werte unter {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**Du hast eine Tabellendatei oder eine FIT-Datei.** Die kann Shotbook nicht lesen. Speichere sie als CSV, oder kopiere die Spalte.',
    '**Shotbook fragt, was ein Komma bedeutet.** Wähle die Antwort, die zur Anzeige deines Chronographen passt.',
    '**Du hast gar keine Datei.** Tippe die Geschwindigkeiten in das Feld unter {velocities.title}, mit einem Leerzeichen dazwischen.',
  ],
}
