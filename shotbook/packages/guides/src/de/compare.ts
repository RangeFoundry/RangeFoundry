import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Du erfährst, ob ein Aufbau besser ist oder ob es Glück sein kann.',
  steps: [
    {
      text: 'Schieß mit jedem Aufbau eine Gruppe, auf dieselbe Entfernung und mit gleich vielen Schüssen. Nimm mindestens je 15, besser 20, und 35, wenn du auch Geschwindigkeiten misst.',
    },
    {
      text: 'Schreib in der Sitzung oder der Gruppe unter {session.notes}, was du geändert hast, oder tippe eine Notiz an, etwa {note.newScope}. So weißt du später noch, woran es lag.',
    },
    {
      text: 'Gib oben in beiden Gruppen die {setup.distance} an. Ohne sie kann die App die Größen nicht vergleichen.',
    },
    {
      text: 'Öffne {nav.compare}, tippe auf {compare.add} und hake beide Gruppen an. Die erste wird A. Am Telefon tippe unter der Liste auf {nav.compare}. Die App schlägt auch Paare vor: Ein Tipp darauf vergleicht sie gleich.',
      see: 'einen Satz mit der Antwort und darunter eine Tabelle.',
    },
    {
      text: 'Lies den Satz. Er nennt die Werte, die sich unterscheiden, oder sagt, dass sich kein Unterschied zeigt oder dass es zu wenige Schüsse sind. Nennt eine Zeile darunter einen einzelnen weit entfernten Schuss, sieh dir den zuerst an. Im Bild hat er einen Ring.',
    },
    {
      text: 'Such in der Tabelle nach farbig hinterlegten Werten. **Hinterlegt heißt: Der Unterschied ist größer, als er durch Zufall meistens wäre.** Die App prüft {stat.cep}, {stat.velocityMean} und {stat.velocitySd}. Die anderen sind nie hinterlegt.',
    },
  ],
  more: {
    title: 'Wie viele Schüsse braucht das?',
    points: [
      '**Glück macht viel aus.** Schieß zweimal 5 Schüsse mit demselben Gewehr. In etwa der Hälfte aller Versuche ist eine Gruppe mindestens 1,3-mal so groß wie die andere.',
      '**Ein Aufbau streut doppelt so stark:** Mit je 5 Schüssen zeigt die App das in etwa 3 von 10 Versuchen, mit je 10 in 7, mit je 20 fast immer.',
      '**Eineinhalbmal so stark:** Mit je 5 Schüssen in etwa 1 von 10 Versuchen, mit je 10 in 3, mit je 20 in mehr als der Hälfte. Mit Geschwindigkeiten braucht es etwas mehr.',
    ],
  },
  trouble: [
    '**Zu wenige Schüsse:** Schieß mit beiden weiter. Mehrere Gruppen zählen zusammen, wenn jeder Aufbau seine eigene Sitzung hat: Wähle über der Liste {nav.sessions}.',
    '**Eine Größe wird nicht verglichen:** Einer Gruppe fehlt die Entfernung, oder sie ist nur vorgeschlagen. Gib sie oben in der Gruppe an oder bestätige sie. Über der Tabelle sagt die App, welche Gruppe es ist.',
    '**Nichts ist hinterlegt:** Ein kleiner Unterschied kann trotzdem da sein. Mehr Schüsse können ihn zeigen.',
  ],
}
