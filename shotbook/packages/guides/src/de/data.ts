import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Deine Sitzungen liegen in einer Datei, und du kannst sie auf ein anderes Gerät mitnehmen.',
  steps: [
    {
      text: 'Öffne {nav.sessions} und tippe auf {file.save}. Mach das nach jedem Tag auf dem Schießstand.',
      note: 'Deine Sitzungen sind nur in diesem Browser, auf diesem Gerät. Es gibt kein Konto, also hat auch niemand sonst eine Kopie. Auf dem Telefon findest du {file.save} im Menü ⋮ neben dem Titel.',
      see: 'eine Datei, deren Name auf .shotbook.json endet.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'Öffne Shotbook auf einem anderen Gerät, tippe auf {file.open} und wähle diese Datei.',
      note: '**Eine Datei mit mehreren Sitzungen ersetzt die auf dem Gerät,** speichere diese also vorher. Hast du auf dem Telefon schon Sitzungen, findest du auch {file.open} im Menü ⋮.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'Willst du nur eine Sitzung speichern, tippe daneben auf ⋮ und dann auf {session.saveFile}.',
      note: 'Am Computer ist das der Pfeil ↓ daneben. Öffnest du auf dem anderen Gerät mit {file.open} eine Datei mit nur einer Sitzung, kommt sie zu den Sitzungen dort hinzu.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'Leg Shotbook auf dem iPhone oder iPad auf den Home-Bildschirm.',
      note: '**Safari kann deine Sitzungen löschen, wenn du Shotbook eine Woche nicht besuchst.** Bei Shotbook auf dem Home-Bildschirm macht Safari das nicht. Öffne Shotbook in Safari, tippe oben (das Telefon mit dem Pfeil) oder unter {nav.settings} auf {install.action} und folge den Schritten. Auf dem Home-Bildschirm ist Shotbook am Anfang leer, öffne also deine Datei darin.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Gut zu wissen',
    points: [
      '**Offline?** Nach deinem ersten Besuch öffnet sich Shotbook auch ohne Verbindung. Die Lochsuche für Fotos wird einmal geladen: von selbst kurz nach dem Öffnen von Shotbook oder mit deinem ersten Foto.',
      '**Willst du jemandem ein Ergebnis zeigen,** öffne die Gruppe, tippe oben auf ⋮ und dann auf {result.picture}.',
      '**Auf Papier oder als PDF:** Öffne eine Sitzung, eine Gruppe, einen Vergleich oder die Ergebnisse einer Disziplin und tippe auf {print}. Bei einer Sitzung oder Gruppe kann es im Menü ⋮ stehen. Im Druckfenster kannst du auch ein PDF sichern. Shotbook auf dem Home-Bildschirm eines iPhones oder iPads kann nicht drucken. Sichere dort eine Datei, öffne sie in Safari oder am Computer und drucke von da.',
      '**Fotos sind nicht in der Datei.** Sie bleiben auf dem Gerät, auf dem du sie gemacht hast.',
      '**Eine ältere Version von Shotbook** ersetzt alle ihre Sitzungen, auch wenn die Datei nur eine enthält. Aktualisiere Shotbook dort vorher.',
    ],
  },
  trouble: [
    '{save.notSaved} **steht oben.** Tippe auf {save.toFile}, bevor du die Seite schließt.',
    '**Du nutzt ein privates Fenster oder einen Browser, der Websitedaten blockiert.** Dort bleibt nichts gespeichert. Speichere eine Datei, bevor du das Fenster schließt.',
    '**Du willst die Browserdaten löschen.** Damit sind auch deine Sitzungen weg. Speichere vorher eine Datei.',
  ],
}
