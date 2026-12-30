import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Fotografiere deine Papierscheibe, prüfe die Markierungen, und du kennst die Größe deiner Gruppe.',
  steps: [
    {
      text: 'Öffne {nav.sessions} und tippe auf {camera.take}.',
      note: 'Hast du schon ein Foto, oder sitzt du am Computer? Dann tippe auf {photo.choose}. Beim ersten Mal erklärt Shotbook die Kamera: Tippe auf {continue} und erlaube dann den Zugriff. Keine Scheibe zur Hand? Tippe auf dem leeren ersten Bildschirm auf {example.try}.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Bring die ganze Scheibe in den Umriss und tippe auf den runden Knopf.',
      note: 'Halte das Telefon gerade vor die Scheibe. Bei einem schrägen Foto können die Größen falsch sein.',
      see: 'dein Foto, mit einer Markierung auf jedem Loch, das Shotbook gefunden hat.',
      pictures: [
        { name: 'camera', caption: '**✓** ganze Scheibe, gerade von vorn' },
        { name: 'cut', caption: '**✗** abgeschnitten' },
        { name: 'angle', caption: '**✗** schräg' },
      ],
    },
    {
      text: 'Sag unter dem Foto, welche Bilder ein Schussloch zeigen.',
      note: 'Bei diesen Markierungen ist sich Shotbook nicht sicher, deshalb zählen sie noch nicht. Bei einem Bild tippe auf {photo.isHole} oder {photo.noneHoles 1}. Bei mehreren tippe zuerst jedes an, das kein Schussloch zeigt, dann den Knopf mit der Antwort. Markierungen neben den Ringen sind schon durchgestrichen: Tippe sie nur an, wenn dort ein Schussloch ist. Keine Bilder? Dann gibt es nichts zu prüfen.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tippe auf jedes Loch, das keine Markierung hat.',
      note: 'Shotbook markiert die Löcher, übersieht aber manche. Leg also das Papier neben dich, geh deine Schüsse einzeln durch und ergänze, was fehlt.',
      see: 'so viele Markierungen, wie du Schüsse abgegeben hast.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Sieh unter dem Foto nach, welche Scheibe gewählt ist.',
      note: 'Hast du auf eine andere geschossen? Tippe auf {photo.changeValues}, dann auf die richtige. Davon hängt die Größe deiner Gruppe ab.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Tippe auf {photo.addShots 5}.',
      note: 'Auf deinem Knopf steht die Zahl deiner Schüsse. Darüber stehen deine Ringe und die Größe deiner Gruppe. Entfernung und Patrone kannst du später angeben. Speichern bestätigt die Scheibe und die anderen Werte, die dort stehen. Stimmt etwas nicht? Tippe auf {photo.changeValues}.',
      see: 'deine Gruppe, mit dem Ringwert oder der Nummer auf jedem Schuss.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Lies oben den {stat.extremeSpread} ab.',
      note: 'Das ist die Größe deiner Gruppe: der Abstand der zwei Schüsse, die am weitesten auseinanderliegen, von Mitte zu Mitte.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Gut zu wissen',
    points: [
      '**Am Computer** kannst du das Foto auch auf die Seite ziehen.',
      '**Mehrere Fotos?** Wähle sie zusammen aus. Aus jedem wird eine eigene Gruppe, in der Sitzung des Tages, an dem es aufgenommen wurde. Was für alle gilt, sagst du einmal. Die kleinen Bilder oben führen zu jedem Foto. Nach dem letzten siehst du die Sitzung. Unter {session.open} steht, was noch nicht bestätigt ist: Ein Tipp übernimmt es für alle Scheiben. Fehlt nur die Patrone, und die Ringe stehen schon? Dann steht {score.chooseCartridge} bei den Ringen. Hast du die gleiche Scheibe schon einmal beschossen? Dann übernimmt {session.useThese}, womit du beim letzten Mal geschossen hast.',
    ],
  },
  trouble: [
    '**Da ist eine Markierung, aber kein Loch.** Tippe auf die Markierung, dann auf {photo.deleteMark}.',
    '**Es wurde keine Scheibe gefunden.** Tippe auf {setup.face}, wähle deine und tippe auf {scale.fitFace}.',
    '**Deine Scheibe passt nicht oder fehlt in der Liste.** Nimm {scale.twoPoints}: Tippe auf beide Enden einer Strecke, die du kennst, etwa einer Papierkante, dann auf deinen Haltepunkt. Gib den Abstand der Punkte ein und tippe auf {scale.use}.',
    '**Du hast kein Foto.** Tippe auf {sessions.withoutPhoto}, dann auf die Stelle jedes Schusses. Hast du auf dem Telefon schon Sitzungen, findest du {sessions.withoutPhoto} im Menü ⋮.',
  ],
}
