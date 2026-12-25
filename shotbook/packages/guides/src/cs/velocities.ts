import type { Guide } from '../index.ts'

export const velocities: Guide = {
  result: 'Rychlosti z chronografu jsou ve vaší skupině, s průměrem a směrodatnou odchylkou.',
  steps: [
    {
      text: 'Otevřete svou skupinu. Pokud ještě žádnou nemáte, klepněte na {sessions.withoutPhoto} a pak na {session.addGroup}. Na telefonu se střelbami je první tlačítko v nabídce ⋮.',
    },
    {
      text: 'Sjeďte dolů, klepněte na {velocities.title} a pak na {import.action}.',
    },
    {
      text: 'Klepněte na {import.open} a vyberte soubor z chronografu. Nebo zkopírujte sloupec nebo řádek s rychlostmi a vložte ho pod {import.paste}.',
      see: 'seznam rychlostí, každou se zaškrtnutím.',
    },
    {
      text: 'Pokud u {import.unit} není nic vybráno, vyberte jednotku, kterou ukazuje chronograf.',
    },
    {
      text: 'Porovnejte průměr s chronografem. Zrušte zaškrtnutí u všeho, co nebyla vaše rána.',
      see: 'stejný průměr. Směrodatná odchylka může být o něco větší, protože ji některé přístroje počítají jinak.',
    },
    {
      text: 'Klepněte na {import.add 5}, se svým počtem.',
      see: 'seznam ve své skupině a hodnoty v části {group.statistics}.',
    },
  ],
  trouble: [
    '**Tabulku nebo soubor FIT** aplikace nepřečte. Uložte je jako CSV, nebo zkopírujte sloupec.',
    '**Aplikace se ptá, co znamená čárka:** vyberte odpověď, která odpovídá displeji chronografu.',
    '**Žádný soubor:** napište rychlosti do pole pod {velocities.title}, oddělené mezerou.',
  ],
}
