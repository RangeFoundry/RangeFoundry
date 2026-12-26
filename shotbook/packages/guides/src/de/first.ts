import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Ein Foto deiner Papierscheibe gibt dir die Größe deiner Gruppe.',
  steps: [
    {
      text: 'Öffne {nav.sessions} und tippe auf {camera.take} oder {photo.choose}. Beim ersten Mal erklärt die App die Kamera: Tippe auf {continue} und erlaube sie dann. Am Computer wählst du eine Fotodatei oder ziehst sie auf die Seite. Wählst du mehrere Fotos, wird aus jedem eine eigene Gruppe, in der Sitzung des Tages, an dem es aufgenommen wurde.',
    },
    {
      text: 'Halte das Telefon gerade vor die Scheibe. Bring die ganze Scheibe in den Umriss und tippe auf den runden Knopf.',
      see: 'dein Foto, mit einem Ring um jedes Loch, das die App gefunden hat.',
    },
    {
      text: 'Vergleiche das Foto mit deinem Papier. **Die Suche übersieht Löcher.** Tippe auf jedes Loch, das keinen Ring hat. Ein gestrichelter Ring mit Fragezeichen zählt noch nicht: Tippe darauf, dann auf {photo.isHole} oder {photo.deleteMark}.',
      see: 'so viele Markierungen, wie du Schüsse abgegeben hast.',
    },
    {
      text: 'Sieh nach, was bei {setup.face} steht. Ist es nicht deine Scheibe, tippe darauf und wähle deine. Die Größe der Gruppe hängt davon ab.',
    },
    {
      text: 'Tippe auf {photo.addShots 5}, mit deiner eigenen Zahl. Fragt die App nach Scheibe oder Maßstab, prüfe beides und sag Ja.',
      see: 'deine Gruppe, mit einer Nummer an jedem Schuss.',
    },
    {
      text: 'Lies oben {stat.extremeSpread}. Das ist die Größe deiner Gruppe: der Abstand der zwei Schüsse, die am weitesten auseinanderliegen, von Mitte zu Mitte.',
    },
  ],
  trouble: [
    '**Ein Ring, wo kein Loch ist:** Wähle {delete} und tippe auf den Ring.',
    '**Keine Scheibe gefunden:** Tippe auf {setup.face}, wähle deine und tippe auf {scale.fitFace}. Oder nimm {scale.twoPoints}: Tippe auf beide Enden einer Strecke, die du kennst, etwa einer Papierkante, dann auf deinen Haltepunkt. Gib die Länge ein und tippe auf {scale.use}.',
    '**Kein Foto:** Tippe auf {sessions.withoutPhoto} und {session.addGroup}, dann auf die Stelle jedes Schusses. Am Telefon mit Sitzungen steht das Erste im Menü ⋮.',
  ],
}
