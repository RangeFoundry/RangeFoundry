import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Rychlosti z chronografu jsou ve vaší skupině, s průměrem a směrodatnou odchylkou.',
  steps: [
    {
      text: 'Otevřete svou skupinu.',
      note: 'Ještě žádnou nemáte? Klepněte na {sessions.withoutPhoto} a pak na {session.addGroup}. Na telefonu, kde už střelby jsou, najdete {sessions.withoutPhoto} v nabídce ⋮.',
    },
    {
      text: 'Sjeďte dolů, klepněte na {velocities.title} a pak na {import.action}.',
      pictures: [{ name: 'velocities' }],
    },
    {
      text: 'Klepněte na {import.open} a vyberte soubor z chronografu.',
      note: 'Nebo zkopírujte sloupec či řádek s rychlostmi a vložte ho pod {import.paste}.',
      see: 'seznam rychlostí, u každé zaškrtnutí.',
      pictures: [{ name: 'import' }],
    },
    {
      text: 'Zkontrolujte údaj {import.unit}.',
      note: 'Pokud není vybraná žádná, vyberte tu, kterou ukazuje váš chronograf.',
    },
    {
      text: 'Zrušte zaškrtnutí u všeho, co nebyla vaše rána.',
      note: 'Pak porovnejte průměr s chronografem. Tak si ověříte, že se všechny rychlosti převzaly správně.',
      see: 'stejný průměr. Směrodatná odchylka může být o něco větší, protože ji některé přístroje počítají jinak.',
      pictures: [{ name: 'ticks' }],
    },
    {
      text: 'Klepněte na {import.add 5}.',
      note: 'Na tlačítku uvidíte svůj počet rychlostí.',
      see: 'seznam ve své skupině a hodnoty v části {group.statistics}.',
      pictures: [{ name: 'mean' }],
    },
  ],
  trouble: [
    '**Máte tabulku nebo soubor FIT.** Ty Shotbook nepřečte. Uložte je jako CSV, nebo zkopírujte sloupec.',
    '**Shotbook se ptá, co znamená čárka.** Vyberte odpověď, která odpovídá displeji vašeho chronografu.',
    '**Nemáte vůbec žádný soubor.** Napište rychlosti do pole pod {velocities.title} a oddělte je mezerou.',
  ],
}
