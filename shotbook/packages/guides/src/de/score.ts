import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook zählt deine Ringe nach den Regeln deiner Disziplin zusammen. Das ist kein amtliches Ergebnis.',
  steps: [
    {
      text: 'Öffne eine Gruppe mit Schüssen. Tippe oben auf das Feld mit {setup.cartridge}, {setup.face} und {setup.distance}.',
    },
    {
      text: 'Tippe auf {setup.discipline}, such deine und wähle sie.',
      see: 'die Entfernung und die Scheibe dieser Disziplin.',
    },
    {
      text: 'Hast du so geschossen, tippe auf {setup.useBoth}. Sonst wähle {setup.face} und {setup.distance} selbst. Wähle auch deine {setup.cartridge}.',
    },
    {
      text: 'Am Telefon tippe auf {done}. Geh nach unten, tippe auf {group.statistics} und lies {stat.score}.',
      see: 'die Summe und wie gewertet wurde. In der Liste unter {shots.title} stehen die Ringe jedes Schusses.',
    },
  ],
  more: {
    title: 'Wie ein Loch zählt',
    pictures: [
      { name: 'touch', caption: '**Berühren,** meistens: der beste Ring, den das Loch berührt. Hier 10.' },
      { name: 'centre', caption: '**Mitte:** der Ring, in dem die Mitte des Lochs liegt. Hier 9.' },
      { name: 'outward', caption: '**Nach außen:** der beste Ring um das ganze Loch. Hier 8.' },
    ],
    points: [
      '**Die Regeln** sind die deiner Disziplin auf dieser Scheibe. Ohne Disziplin gilt der Wettbewerb, der deiner Entfernung am nächsten kommt.',
      '**Die Lochgröße** ist der Schusslochprüfer des Wettbewerbs, wenn du eine Disziplin gewählt hast, sonst der Geschossdurchmesser deiner Patrone. Ist eins davon unbekannt, nimmt die App das andere.',
      '**Mehrere Spiegel:** Jeder hat seine eigene Mitte und eigene Ringe. Schüsse auf einen Probespiegel und nicht gewertete Schüsse zählen weder für die Ringe noch für die Gruppe.',
      '**Ganze Ringe oder Zehntel:** Gezählt wird wie in deiner Disziplin, meistens in ganzen Ringen. Wenn ganze Ringe zählen und die Scheibe Zehntel erlaubt, steht die Summe in Zehnteln klein daneben. Wenn deine Disziplin Zehntel zählt, steht nur diese Summe da. Ein Innenzehner bringt keine zusätzlichen Ringe.',
    ],
  },
  trouble: [
    '**Deine Scheibe fehlt in der Liste:** Tippe auf {setup.face}, dann auf {face.add}. Gib den Durchmesser der 10, den Zuwachs je Ring und den Spiegel ein. Die App behält sie auf diesem Gerät und legt sie in die Dateien, die du sicherst.',
    '**Keine Ringe:** Wähle eine Scheibe oder bestätige die vorgeschlagene. Manche Scheiben brauchen auch die {setup.distance} oder die {setup.discipline}, angegeben oder bestätigt. Geschwindigkeiten allein haben keine Ringe.',
    '**Die Lochgröße ist unbekannt:** Wähle dein Diabolo oder eine Patrone mit Geschossdurchmesser.',
  ],
}
