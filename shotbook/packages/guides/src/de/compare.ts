import type { Guide } from '../index.ts'

export const compare: Guide = {
  result: 'Du erfährst, ob ein Aufbau besser ist oder ob es Zufall sein kann.',
  steps: [
    {
      text: 'Schieß mit jedem Aufbau eine Gruppe.',
      note: 'Schieß beide am selben Tag und im Wechsel: fünf mit A, fünf mit B, und wieder von vorn; werden es mehrere Gruppen, bekommt jeder Aufbau seine eigene Sitzung. Bleib bei derselben Entfernung und bei gleich vielen Schüssen. Nimm mindestens je 15, besser 20, und 35, wenn du auch Geschwindigkeiten misst. Bei weniger kann der Zufall den Unterschied verdecken.',
    },
    {
      text: 'Schreib unter {session.notes}, was du geändert hast.',
      note: 'Tippe es ein oder nimm einen Vorschlag, etwa {note.newScope}. So weißt du später noch, woran es lag. Du findest die Notiz in der Sitzung und in jeder ihrer Gruppen.',
      pictures: [{ name: 'note' }],
    },
    {
      text: 'Gib in beiden Gruppen die {setup.distance} an.',
      note: 'Ohne sie kann Shotbook die Größen nicht vergleichen.',
    },
    {
      text: 'Öffne {nav.stats}, tippe auf {compare.this} und dann auf {compare.add} und hake beide Gruppen an.',
      note: 'Die ältere wird A. Tippe dann unter der Liste auf {compare.this}. Shotbook schlägt auch Paare vor: Tippe auf eins, und es wird sofort verglichen.',
      pictures: [{ name: 'picks' }],
    },
    {
      text: 'Lies den Satz mit der Antwort.',
      note: 'Er nennt die Werte, die sich unterscheiden. Oder er sagt, dass sich kein Unterschied zeigt oder dass es für eine Aussage zu wenige Schüsse sind. Nennt eine Zeile darunter einen einzelnen Schuss, der weit weg liegt, sieh dir den zuerst an. Im Bild hat er einen Ring.',
      pictures: [{ name: 'compared' }],
    },
    {
      text: 'Such in der Tabelle nach farbig hinterlegten Werten.',
      note: '**Hinterlegt heißt: Der Unterschied ist größer, als der Zufall ihn meist macht.** Shotbook prüft {stat.cep}, {stat.velocityMean} und {stat.velocitySd}. Die anderen sind nie hinterlegt.',
      pictures: [{ name: 'table' }],
    },
  ],
  more: {
    title: 'Wie viele Schüsse braucht es?',
    pictures: [
      { name: 'tries', caption: 'In wie vielen von 10 Versuchen Shotbook zeigt, dass ein Aufbau stärker streut.' },
    ],
    points: [
      '**Der Zufall macht viel aus.** Schieß zweimal 5 Schüsse mit demselben Gewehr. In etwa der Hälfte aller Versuche ist eine Gruppe mindestens 1,3-mal so groß wie die andere.',
      '**Ein Aufbau streut doppelt so stark?** Mit je 5 Schüssen zeigt Shotbook das in etwa 3 von 10 Versuchen, mit je 10 in 7, mit je 20 fast immer.',
      '**Eineinhalbmal so stark?** Mit je 5 Schüssen in etwa 1 von 10 Versuchen, mit je 10 in 3, mit je 20 in mehr als der Hälfte. Misst du auch Geschwindigkeiten, braucht es ein paar Schüsse mehr.',
    ],
  },
  trouble: [
    '**Es sind zu wenige Schüsse für eine Aussage.** Schieß mit beiden weiter. Mehrere Gruppen zählen zusammen, wenn jeder Aufbau seine eigene Sitzung hat: Wähle über der Liste {nav.sessions}.',
    '**Eine Größe wird nicht verglichen.** Einer Gruppe fehlt die Entfernung, oder sie ist nur vorgeschlagen. Gib sie in dieser Gruppe an oder bestätige sie. Über der Tabelle sagt Shotbook, welche Gruppe es ist.',
    '**Nichts ist hinterlegt.** Ein kleiner Unterschied kann trotzdem da sein. Mehr Schüsse können ihn zeigen.',
  ],
}
