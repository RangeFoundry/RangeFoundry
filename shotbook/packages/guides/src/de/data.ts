import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Deine Sitzungen liegen in einer Datei, und du kannst sie auf ein anderes Gerät mitnehmen.',
  steps: [
    {
      text: 'Deine Sitzungen sind in diesem Browser, auf diesem Gerät. Es gibt kein Konto, also hat auch niemand sonst eine Kopie.',
    },
    {
      text: 'Öffne {nav.sessions} und tippe auf {file.save}. Am Telefon steht das im Menü ⋮ neben dem Titel. Mach das nach jedem Tag auf dem Schießstand.',
      see: 'eine Datei, deren Name auf .shotbook.json endet.',
    },
    {
      text: 'Öffne Shotbook auf dem anderen Gerät, tippe auf {file.open} und wähle diese Datei. Am Telefon mit Sitzungen steht auch das im Menü ⋮. **Eine Datei mit mehreren Sitzungen ersetzt die auf dem Gerät,** sichere diese also vorher.',
    },
    {
      text: 'Für eine einzelne Sitzung tippe daneben auf ⋮ und dann auf {session.saveFile}. Am Computer ist das der Pfeil ↓ daneben. {file.open} fügt eine Datei mit einer Sitzung zu denen auf dem anderen Gerät hinzu.',
    },
    {
      text: 'Leg Shotbook auf dem iPhone oder iPad auf den Home-Bildschirm: Tippe in Safari auf „Teilen“, dann auf „Zum Home-Bildschirm“. **Safari kann deine Sitzungen löschen, wenn du eine Woche nicht da warst.** Bei der App auf dem Home-Bildschirm macht es das nicht. Sie ist am Anfang leer, öffne deine Datei also dort.',
    },
  ],
  more: {
    title: 'Gut zu wissen',
    points: [
      '**Offline:** Nach deinem ersten Besuch öffnet sich Shotbook ohne Verbindung. Die Lochsuche für Fotos lädt einmal: von selbst, kurz nachdem die App offen ist, oder mit deinem ersten Foto.',
      '**Willst du jemandem ein Ergebnis zeigen,** öffne die Gruppe, tippe oben auf ⋮ und dann auf {result.picture}.',
      '**Fotos sind nicht in der Datei.** Sie bleiben auf dem Gerät, auf dem du sie gemacht hast.',
      '**Ein älteres Shotbook** ersetzt alle seine Sitzungen, auch durch eine Datei mit nur einer. Aktualisiere es vorher.',
    ],
  },
  trouble: [
    '{save.notSaved} **steht oben:** Tippe auf {save.toFile}, bevor du die Seite schließt.',
    '**Ein privates Fenster oder ein Browser, der Websitedaten blockiert,** behält nichts. Sichere eine Datei, bevor du es schließt.',
    '**Du löschst die Browserdaten:** Damit sind auch deine Sitzungen weg. Sichere vorher eine Datei.',
  ],
}
