import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Die Geschwindigkeiten deines Chronographen stehen in deiner Gruppe, mit Mittelwert und SD.',
  steps: [
    {
      text: 'Öffne deine Gruppe. Hast du noch keine, tippe auf {sessions.withoutPhoto} und dann auf {session.addGroup}. Am Telefon mit Sitzungen steht das Erste im Menü ⋮.',
    },
    {
      text: 'Geh nach unten, tippe auf {velocities.title} und dann auf {import.action}.',
    },
    {
      text: 'Tippe auf {import.open} und wähle die Datei deines Chronographen. Oder kopiere die Spalte oder die Zeile mit den Geschwindigkeiten und füge sie unter {import.paste} ein.',
      see: 'eine Liste der Geschwindigkeiten, jede mit einem Haken.',
    },
    {
      text: 'Ist bei {import.unit} nichts gewählt, wähle die Einheit, die dein Chronograph zeigt.',
    },
    {
      text: 'Vergleiche den Mittelwert mit deinem Chronographen. Nimm den Haken bei allem weg, was nicht dein Schuss war.',
      see: 'den gleichen Mittelwert. Die SD kann etwas größer sein, weil manche Geräte sie anders berechnen.',
    },
    {
      text: 'Tippe auf {import.add 5}, mit deiner eigenen Zahl.',
      see: 'die Liste in deiner Gruppe und die Werte unter {group.statistics}.',
    },
  ],
  trouble: [
    '**Eine Tabellendatei oder FIT-Datei** kann die App nicht lesen. Speichere sie als CSV, oder kopiere die Spalte.',
    '**Die App fragt, was ein Komma bedeutet:** Wähle die Antwort, die zur Anzeige deines Chronographen passt.',
    '**Keine Datei:** Tippe die Geschwindigkeiten in das Feld unter {velocities.title}, mit einem Leerzeichen dazwischen.',
  ],
}
