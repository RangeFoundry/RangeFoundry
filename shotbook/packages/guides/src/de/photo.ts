import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Jedes Loch hat seine Markierung an der richtigen Stelle, und du kannst den Zahlen trauen.',
  steps: [
    {
      text: 'Nimm eine frische Scheibe und leg das Papier flach hin.',
      note: 'Am besten auf eine einfarbige, matte Unterlage, nicht auf eine andere Scheibe. Dahinter sollte nichts Dunkles sein: Es ist durch die Löcher zu sehen, und im schwarzen Spiegel erkennt man sie dann kaum. Risse, Klebeband und Stiftstriche kann Shotbook für Löcher halten.',
      pictures: [
        { name: 'light', caption: '**✓** gut zu sehen' },
        { name: 'dark', caption: '**✗** dunkel dahinter' },
      ],
    },
    {
      text: 'Fotografiere gerade von vorn, bei gleichmäßigem Licht.',
      note: 'Es soll eine ganze Scheibe im Bild sein. Auf dem Telefon hilft dir der Hinweis unter dem Umriss.',
      pictures: [
        { name: 'good', caption: '**✓** gut' },
        { name: 'cut', caption: '**✗** abgeschnitten' },
        { name: 'angle', caption: '**✗** schräg' },
        { name: 'glare', caption: '**✗** Blendung oder Schatten' },
        { name: 'blur', caption: '**✗** unscharf' },
        { name: 'pasters', caption: '**✗** zerrissen, überklebt' },
      ],
    },
    {
      text: 'Sag unter dem Foto, welche Bilder ein Schussloch zeigen.',
      note: 'Bei diesen Markierungen ist sich Shotbook nicht sicher, deshalb zählen sie noch nicht. Bei einem Bild tippe auf {photo.isHole} oder {photo.noneHoles 1}. Bei mehreren tippe zuerst jedes an, das kein Schussloch zeigt, dann den Knopf mit der Antwort. Markierungen neben den Ringen sind schon durchgestrichen: Tippe sie nur an, wenn dort ein Schussloch ist. Keine Bilder? Dann gibt es nichts zu prüfen.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Tippe auf jedes Loch, das keine Markierung hat.',
      note: 'Shotbook markiert die Löcher, übersieht aber manche, auch auf guten Fotos. Geh deine Schüsse also einzeln durch. Lass den Finger auf einem Loch liegen, dann siehst du es größer und setzt eine neue Markierung, auch dicht neben einer anderen.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Prüfe die Größe der Löcher.',
      note: 'Shotbook wertet mit der Größe, die es auf dem Foto abliest, oder mit einer üblichen. Es nennt sie nur, wenn eine andere Größe andere Ringe gäbe. Ist es nicht deine? Tippe auf {photo.changeValues} und wähle deine {setup.cartridge}.',
      pictures: [{ name: 'cartridge' }],
    },
    {
      text: 'Zähl noch einmal nach und tippe dann auf {photo.addShots 5}.',
      see: 'deine Schüsse auf deinem Foto.',
    },
  ],
  trouble: [
    '**Löcher berühren sich.** Dann haben sie manchmal nur eine gemeinsame Markierung oder gar keine. Tippe unter dem Foto auf {photo.oneMissing} und wähle die Zahl deiner Schüsse. Tippe dann dorthin, wo die anderen sind. Ist dort schon eine Markierung, tippe auf {photo.markAgain}. Viele Schüsse in einem ausgerissenen Loch kann Shotbook nicht unterscheiden: Fotografiere zwischen den Serien oder nimm eine neue Scheibe.',
    '**Zwei Schüsse gingen durch ein Loch.** Tippe auf die Markierung dieses Lochs, dann auf {photo.markAgain}.',
    '**Shotbook hat die falsche Scheibe gewählt.** Manche haben die gleichen Ringe in einer anderen Größe. Tippe unter dem Foto neben der Scheibe auf {photo.changeValues}, dann auf deine. Sind die Schüsse schon gespeichert, wähle sie unter {setup.statistics}: Shotbook fragt, ob es sie auf dem Foto neu messen soll.',
    '**Das erste Foto dauert etwas länger.** Die Lochsuche wird einmal geladen, etwa 1,6 MB: von selbst kurz nach dem Öffnen von Shotbook oder mit deinem ersten Foto. Danach gehen Fotos auch offline.',
  ],
}
