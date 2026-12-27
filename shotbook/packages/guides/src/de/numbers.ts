import type { Guide } from '../index.ts'

export const numbers: Guide = {
  result: 'Du weißt, auf welche Zahl du schauen musst und wie weit du ihr trauen kannst.',
  steps: [
    {
      text: 'Öffne eine Gruppe mit Schüssen, scroll nach unten und tippe auf {group.statistics}.',
      pictures: [{ name: 'values' }],
    },
    {
      text: 'Willst du anderen die Größe deiner Gruppe nennen, lies den {stat.extremeSpread} ab.',
      note: 'Das ist der Abstand der zwei Schüsse, die am weitesten auseinanderliegen. Die anderen Schüsse spielen dafür keine Rolle.',
      pictures: [{ name: 'spread' }],
    },
    {
      text: 'Willst du einen Aufbau beurteilen, lies den {stat.meanRadius} ab.',
      note: 'Er sagt, wie weit deine Schüsse im Schnitt von der Mitte der Gruppe entfernt sind. Hier zählt also jeder Schuss.',
      pictures: [{ name: 'radius' }],
    },
    {
      text: 'Willst du Gruppen vergleichen, lies den {stat.cep} ab.',
      note: 'Der Wert ist ähnlich: Etwa die Hälfte deiner Schüsse liegt höchstens so weit von der Mitte entfernt. Auch Shotbook vergleicht Gruppen damit.',
      pictures: [{ name: 'cep' }],
    },
    {
      text: 'Willst du einen Wert auf der Scheibe sehen, tippe ihn unter {group.statistics} an.',
      note: 'Tippe auf dem Telefon zuerst auf {overlay.title}.',
      pictures: [{ name: 'onTarget' }],
    },
    {
      text: 'Lies bei Geschwindigkeiten die {stat.velocitySd} ab.',
      note: 'Der Wert sagt, wie stark sie um ihren Mittelwert schwanken: je kleiner, desto gleichmäßiger. {stat.velocityEs} ist die höchste minus die niedrigste.',
      pictures: [{ name: 'evenness' }],
    },
  ],
  more: {
    title: 'Wie weit du ihnen trauen kannst',
    pictures: [{ name: 'ranges', caption: 'Wofür eine SD von 10 stehen kann.' }],
    points: [
      '**Wenige Schüsse ergeben nur grobe Zahlen.** Eine SD von 10 aus 5 Schüssen kann für alles von 6 bis 29 stehen. Aus 20 Schüssen sind es 8 bis 15. Shotbook zeigt diesen Bereich unter der SD.',
      '**Sag immer dazu, wie viele Schüsse es waren.** Mit demselben Gewehr werden Gruppen aus 10 Schüssen etwa ein Viertel größer als Gruppen aus 5.',
      '**Wohin müssen die Treffer?** Das steht ab 5 Schüssen unter {stat.offset}, wenn {setup.distance} und Haltepunkt angegeben sind, und stimmt nur, wenn das Foto aufrecht ist. {sight.chance} heißt: Schieß mehr, bevor du die Visierung verstellst.',
    ],
  },
  trouble: [
    '**Du siehst keine Winkel.** Gib oben in der Gruppe die {setup.distance} an oder bestätige die vorgeschlagene.',
    '**Ein Schuss soll nicht zählen.** Setz daneben den Haken bei {shots.flyer}. Tu das nur, wenn du weißt, was schiefging.',
  ],
}
