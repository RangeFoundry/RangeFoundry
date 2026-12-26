import type { Guide } from '../index.ts'

export const first: Guide = {
  result: 'Jedna fotka papírového terče vám dá velikost skupiny.',
  steps: [
    {
      text: 'Otevřete {nav.sessions} a klepněte na {camera.take} nebo {photo.choose}. Poprvé aplikace vysvětlí fotoaparát: klepněte na {continue} a pak ho povolte. Na počítači vyberte soubor s fotkou nebo ho přetáhněte na stránku. Když vyberete více fotek, z každé bude samostatná skupina, a to ve střelbě ze dne, kdy byla pořízena.',
    },
    {
      text: 'Držte telefon rovně před terčem. Umístěte celý terč do obrysu a klepněte na kulaté tlačítko.',
      see: 'svou fotku s kroužkem kolem každého zásahu, který aplikace našla.',
    },
    {
      text: 'Porovnejte fotku s papírem. **Hledání zásahy přehlíží.** Klepněte na každý zásah bez kroužku. Čárkovaný kroužek s otazníkem se zatím nepočítá: klepněte na něj a pak na {photo.isHole} nebo {photo.deleteMark}.',
      see: 'tolik značek, kolik jste vystřelili ran.',
    },
    {
      text: 'Podívejte se, co je u {setup.face}. Pokud to není váš terč, klepněte tam a vyberte svůj. Závisí na tom velikost skupiny.',
    },
    {
      text: 'Klepněte na {photo.addShots 5}, se svým počtem. Když se aplikace zeptá na terč nebo měřítko, zkontrolujte je a potvrďte.',
      see: 'svou skupinu s číslem u každé rány.',
    },
    {
      text: 'Nahoře si přečtěte {stat.extremeSpread}. To je velikost vaší skupiny: vzdálenost dvou nejvzdálenějších ran, od středu ke středu.',
    },
  ],
  trouble: [
    '**Kroužek tam, kde zásah není:** vyberte {delete} a klepněte na kroužek.',
    '**Terč nenalezen:** klepněte na {setup.face}, vyberte svůj a klepněte na {scale.fitFace}. Nebo použijte {scale.twoPoints}: klepněte na oba konce vzdálenosti, kterou znáte, třeba okraje papíru, a pak na záměrný bod. Zadejte délku a klepněte na {scale.use}.',
    '**Bez fotky:** klepněte na {sessions.withoutPhoto} a {session.addGroup}, pak na místo každé rány. Na telefonu se střelbami je první tlačítko v nabídce ⋮.',
  ],
}
