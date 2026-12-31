import type { Guide } from '../index.ts'

export const score: Guide = {
  result: 'Shotbook zählt deine Ringe nach den Regeln deiner Disziplin zusammen. Das ist kein amtliches Ergebnis.',
  steps: [
    {
      text: 'Öffne eine Gruppe mit Schüssen und tippe unter der Scheibe auf {setup.statistics}.',
      note: 'Auf einem breiten Bildschirm steht {setup.statistics} rechts neben der Scheibe.',
      pictures: [{ name: 'setup' }],
    },
    {
      text: 'Tippe auf {setup.discipline}, such deine und wähle sie.',
      note: 'Deine fehlt? Lege sie selbst an: {nav.library}, {library.disciplines}.',
      see: 'die Entfernung und die Scheibe dieser Disziplin.',
    },
    {
      text: 'Hast du so geschossen? Tippe auf {setup.useBoth}.',
      note: 'Wenn nicht, wähle {setup.face} und {setup.distance} selbst. Wähle auch deine {setup.cartridge}. Wenn du magst, gib unter {setup.weapon} auch deine Waffe an: Shotbook merkt sie sich unter {nav.library}.',
      pictures: [{ name: 'offer' }],
    },
    {
      text: 'Scroll nach unten, tippe auf {group.statistics} und lies die {stat.score} ab.',
      note: 'Tippe auf dem Telefon zuerst auf {done}.',
      see: 'die Summe und wie gewertet wurde. In der Liste unter {shots.title} stehen die Ringe jedes Schusses.',
      pictures: [{ name: 'score' }],
    },
  ],
  more: {
    title: 'Wie ein Loch zählt',
    pictures: [
      {
        name: 'touch',
        caption: '**Berühren,** bei den meisten Disziplinen: der beste Ring, den das Loch berührt. Hier 10.',
      },
      { name: 'centre', caption: '**Mitte:** der Ring, in dem die Mitte des Lochs liegt. Hier 9.' },
      { name: 'outward', caption: '**Ganzes Loch:** der beste Ring, in dem das ganze Loch liegt. Hier 8.' },
    ],
    points: [
      '**Welche Regeln?** Die deiner Disziplin auf dieser Scheibe. Hast du keine gewählt, nimmt Shotbook die Regeln der Disziplin, deren Entfernung deiner am nächsten kommt, und ohne Entfernung die üblichen dieser Scheibe.',
      '**Wie groß ist das Loch?** So groß wie der Schusslochprüfer deiner Disziplin, wenn du eine gewählt hast, sonst wie der Geschossdurchmesser deiner Patrone. Ist eins davon unbekannt, nimmt Shotbook das andere. Fehlt beides, nimmt es die Größe, die das Foto klar zeigt, sonst die kleinste übliche, und sagt das, wenn eine andere Größe andere Ringe gäbe.',
      '**Mehrere Spiegel?** Jeder hat seine eigene Mitte und seine eigenen Ringe. Schüsse auf einen Probespiegel und nicht gewertete Schüsse zählen weder für die Ringe noch für die Gruppe.',
      '**Ein Schuss ging daneben?** Tippe in der Liste {shots.title} unter den Schüssen bei {shots.missed} auf **+**. Er gehört dann zu deinen Schüssen und zählt 0 Ringe.',
      '**Ganze Ringe oder Zehntel?** Gezählt wird wie in deiner Disziplin, meistens in ganzen Ringen. Erlaubt die Scheibe auch Zehntel, steht deren Summe klein daneben. Zählt deine Disziplin Zehntel, siehst du nur diese Summe. Ein Innenzehner bringt keine zusätzlichen Ringe.',
      '**Das Ergebnis einer ganzen Sitzung?** Setze die {setup.discipline} einmal, oben in der Sitzung: Sie gilt für alle ihre Scheiben. Dort stehen die Summe und wie viel möglich ist, jeder Teil und wie viele Schüsse fehlen oder zu viel sind. Solange Scheiben noch nicht bestätigt sind, siehst du den Zwischenstand und aus wie vielen Scheiben er ist. Bei einer Kombi siehst du auch den Präzisionsteil als eigenes Ergebnis.',
      '**Viele Sitzungen ohne Disziplin?** Ab zwei steht das oben in der {nav.stats}. Tippe dort auf {later.add}: Eine Antwort gilt für alle Sitzungen auf derselben Scheibe und Entfernung. Sitzungen, die nicht dazu passen, bleiben, wie sie sind, und nichts, was du angegeben hast, wird ersetzt. Schließt du die Zeile, kommt sie nach fünf weiteren solchen Sitzungen wieder.',
    ],
  },
  trouble: [
    '**Shotbook fragt, ob es die Schüsse neu messen soll.** Du hast eine andere Scheibe gewählt als vorher. Wurden die Schüsse auf einem Foto nach den Ringen der alten Scheibe gemessen, stimmt die Wertung nicht mehr: Tippe auf {photo.again.action}. Ist das Foto nicht auf diesem Gerät, mach ein neues.',
    '**Deine Scheibe fehlt in der Liste.** Tippe auf {setup.face}, dann auf {face.add}. Gib den Durchmesser der 10 ein, um wie viel er je Ring wächst, und den Durchmesser des Spiegels. Shotbook behält sie auf diesem Gerät und nimmt sie in die Dateien auf, die du speicherst.',
    '**Shotbook zeigt keine Ringe.** Wähle eine Scheibe oder bestätige die vorgeschlagene. Bei manchen Scheiben musst du auch die {setup.distance} oder die {setup.discipline} angeben oder bestätigen. Für Geschwindigkeiten allein gibt es keine Ringe.',
    '**Die Ringe beruhen auf einer Annahme.** Shotbook weiß nicht, wie groß deine Löcher sind oder nach welchen Regeln du geschossen hast. Wähle dein Diabolo oder eine Patrone mit Geschossdurchmesser.',
  ],
}
