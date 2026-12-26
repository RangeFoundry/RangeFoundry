import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Du weißt, welche Zahl du brauchst und wie weit du ihr trauen kannst.',
  steps: [
    {
      text: 'Öffne eine Gruppe mit Schüssen, geh nach unten und tippe auf {group.statistics}.',
    },
    {
      text: '**Willst du anderen die Größe deiner Gruppe nennen,** lies {stat.extremeSpread}: den Abstand der zwei Schüsse, die am weitesten auseinanderliegen. Alle anderen Schüsse spielen dafür keine Rolle.',
      pictures: [{ name: 'spread', caption: 'Zwei Schüsse zählen.' }],
    },
    {
      text: '**Willst du einen Aufbau beurteilen,** lies {stat.meanRadius}: wie weit deine Schüsse im Mittel vom Mittelpunkt der Gruppe entfernt sind.',
      pictures: [{ name: 'radius', caption: 'Jeder Schuss zählt.' }],
    },
    {
      text: '{stat.cep} ist ähnlich: Etwa die Hälfte der Schüsse liegt in diesem Abstand vom Mittelpunkt oder näher. Damit vergleicht die App Gruppen.',
    },
    {
      text: '**Um einen Wert auf der Scheibe zu sehen,** tippe ihn unter {group.statistics} an. Auf dem Handy tippe zuerst auf {overlay.title}.',
    },
    {
      text: '**Bei Geschwindigkeiten** lies {stat.velocitySd}: wie stark sie um ihren Mittelwert schwanken. Kleiner heißt gleichmäßiger. {stat.velocityEs} ist die schnellste minus die langsamste.',
    },
  ],
  more: {
    title: 'Wie weit du ihnen trauen kannst',
    points: [
      '**Die Zahl der Schüsse macht viel aus.** Mit demselben Gewehr werden Gruppen aus 10 Schüssen etwa ein Viertel größer als Gruppen aus 5. Sag immer dazu, wie viele Schüsse es waren.',
      '**Wenige Schüsse, ungenaue Zahlen.** Eine SD von 10 aus 5 Schüssen kann für alles von 6 bis 29 stehen. Aus 20 Schüssen sind es 8 bis 15. Die App zeigt diesen Bereich unter der SD.',
    ],
  },
  trouble: [
    '**Keine Winkel:** Gib oben in der Gruppe die {setup.distance} an oder bestätige die vorgeschlagene.',
    '**Ein Schuss soll nicht zählen:** Setze daneben den Haken bei {shots.flyer}. Tu das nur, wenn du weißt, was schiefging.',
  ],
}
