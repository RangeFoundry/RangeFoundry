import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Vyfoťte papírový terč, zkontrolujte značky a víte, jak velká je vaše skupina.',
  steps: [
    {
      text: 'Otevřete {nav.sessions} a klepněte na {camera.take}.',
      note: 'Už fotku máte, nebo sedíte u počítače? Klepněte na {photo.choose}. Při prvním focení Shotbook vysvětlí, k čemu fotoaparát potřebuje: klepněte na {continue} a pak přístup povolte. Nemáte po ruce terč? Na prázdné první obrazovce klepněte na {example.try}.',
      pictures: [{ name: 'start' }],
    },
    {
      text: 'Umístěte celý terč do obrysu a klepněte na kulaté tlačítko.',
      note: 'Držte telefon rovně před terčem. Při focení ze strany mohou rozměry vyjít špatně.',
      see: 'svou fotku se značkou na každém zásahu, který Shotbook našel.',
      pictures: [
        { name: 'camera', caption: '**✓** celý terč, přímo zepředu' },
        { name: 'cut', caption: '**✗** oříznutý' },
        { name: 'angle', caption: '**✗** šikmo' },
      ],
    },
    {
      text: 'Pod fotkou řekněte, na kterých obrázcích je zásah.',
      note: 'U těchto značek si Shotbook není jistý, proto se zatím nepočítají. U jednoho obrázku klepněte na {photo.isHole} nebo {photo.noneHoles 1}. Když je jich víc, klepněte nejdřív na každý, na kterém není zásah, a pak na tlačítko s odpovědí. Značky mimo kruhy už jsou přeškrtnuté: klepněte na ně, jen když je tam zásah. Žádné obrázky? Pak není co kontrolovat.',
      pictures: [{ name: 'unsure' }],
    },
    {
      text: 'Klepněte na každý zásah, který nemá značku.',
      note: 'Shotbook zásahy označí, ale některé přehlédne. Mějte proto papír vedle sebe, projděte své rány jednu po druhé a doplňte, co chybí.',
      see: 'tolik značek, kolik jste vystřelili ran.',
      pictures: [{ name: 'missed' }],
    },
    {
      text: 'Pod fotkou zkontrolujte, který terč je vybraný.',
      note: 'Není to ten, na který jste stříleli? Klepněte na {photo.changeValues} a pak na ten svůj. Závisí na tom velikost skupiny.',
      pictures: [{ name: 'face' }],
    },
    {
      text: 'Klepněte na {photo.addShots 5}.',
      note: 'Na tlačítku uvidíte svůj počet ran. Nad ním jsou vaše body a velikost skupiny. Vzdálenost a náboj můžete zadat později. Uložením potvrdíte terč a ostatní hodnoty, které tam jsou. Není něco správně? Klepněte na {photo.changeValues}.',
      see: 'svou skupinu s hodnotou nebo číslem na každé ráně.',
      pictures: [{ name: 'save' }],
    },
    {
      text: 'Nahoře si přečtěte {stat.extremeSpread}.',
      note: 'To je velikost vaší skupiny: vzdálenost mezi středy dvou ran, které jsou od sebe nejdál.',
      pictures: [{ name: 'result' }],
    },
  ],
  more: {
    title: 'Dobré vědět',
    points: [
      '**Na počítači** můžete fotku také přetáhnout na stránku.',
      '**Více fotek?** Vyberte je najednou. Z každé bude samostatná skupina, a to ve střelbě ze dne, kdy byla fotka pořízena. Co platí pro všechny, zadáte jednou. Malé obrázky nahoře vedou ke každé fotce. Po poslední uvidíte střelbu. V části {session.open} je to, co ještě potvrdit: jedním klepnutím to nastavíte pro všechny terče. Chybí jen náboj a body už jsou spočítané? Pak je {score.chooseCartridge} u bodů. Stříleli jste už na stejný terč? Pak {session.useThese} převezme, s čím jste stříleli naposledy.',
    ],
  },
  trouble: [
    '**Je tam značka, ale žádný zásah.** Klepněte na značku a pak na {photo.deleteMark}.',
    '**Terč se nenašel.** Klepněte na {setup.face}, vyberte svůj a klepněte na {scale.fitFace}.',
    '**Váš terč nesedí, nebo není v seznamu.** Použijte {scale.twoPoints}: klepněte na oba konce vzdálenosti, kterou znáte, třeba okraje papíru, a pak na svůj záměrný bod. Zadejte vzdálenost a klepněte na {scale.use}.',
    '**Nemáte fotku.** Klepněte na {sessions.withoutPhoto}, pak na místo každé rány. Na telefonu, kde už střelby jsou, najdete {sessions.withoutPhoto} v nabídce ⋮.',
  ],
}
