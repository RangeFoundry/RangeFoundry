import type { Guide } from '../index.ts'

export const photo: Guide = {
  result: 'Jedes Loch hat seine Markierung an der richtigen Stelle, und du kannst den Zahlen trauen.',
  steps: [
    {
      text: 'Nimm eine frische Scheibe und leg das Papier flach hin. Risse, Klebeband und Stiftstriche hält die App leicht für Löcher.',
    },
    {
      text: 'Fotografiere gerade von vorn, bei gleichmäßigem Licht, mit einer ganzen Scheibe im Bild. Am Telefon folge dem Hinweis unter dem Umriss.',
      pictures: [
        { name: 'good', caption: '**✓ Gut**' },
        { name: 'cut', caption: '**✗** abgeschnitten' },
        { name: 'angle', caption: '**✗** schräg' },
        { name: 'glare', caption: '**✗** Blendung, Schatten' },
        { name: 'blur', caption: '**✗** unscharf' },
        { name: 'pasters', caption: '**✗** zerrissen, überklebt' },
      ],
    },
    {
      text: 'Wähle oben deine {setup.cartridge}. Jetzt weiß die App, wie groß die Löcher sind, und sucht noch einmal, wenn das hilft. Schlägt sie eine Größe vor, bestätige sie nur, wenn es die deines Geschosses ist.',
    },
    {
      text: '**Die Suche übersieht Löcher, auch auf guten Fotos.** Geh deine Schüsse einzeln durch. Tippe bei {mode.add} auf jedes Loch ohne Ring. Lass den Finger darauf liegen, dann siehst du es größer.',
      pictures: [{ name: 'missed', caption: 'Ein Loch hat noch keinen Ring: Tippe darauf.' }],
    },
    {
      text: 'Ein gestrichelter Ring ist unsicher. Tippe darauf, dann auf {photo.isHole} oder {photo.deleteMark}.',
    },
    {
      text: 'Zähl noch einmal nach und tippe auf {photo.addShots 5}.',
      see: 'deine Schüsse auf deinem Foto.',
    },
  ],
  trouble: [
    '**Löcher, die sich berühren,** haben oft zusammen einen Ring oder keinen. Tippe auf {photo.scaleAndHoles}, gib die Zahl der Schüsse ein und tippe auf {photo.searchAgain}. Eine neue Suche behält die Markierungen, die du gesetzt, verschoben oder bestätigt hast.',
    '**Zwei Schüsse durch ein Loch:** Tippe auf den Ring dieses Lochs, dann auf {photo.markAgain}.',
    '**Manche Scheiben haben die gleichen Ringe in anderer Größe.** Tippe auf {setup.face}, dann auf die, auf die du geschossen hast. Sind die Schüsse schon gespeichert, fragt die App, ob sie auf ihrem Foto neu gemessen werden sollen.',
    '**Die Lochsuche lädt einmal,** etwa 0,8 MB: von selbst, kurz nachdem die App offen ist, oder mit deinem ersten Foto, das dann etwas länger dauert. Danach gehen Fotos auch offline.',
  ],
}
