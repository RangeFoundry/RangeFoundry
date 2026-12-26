import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Vaše střelby jsou v souboru a můžete je přenést do jiného zařízení.',
  steps: [
    {
      text: 'Otevřete {nav.sessions} a klepněte na {file.save}. Udělejte to po každém dni na střelnici.',
      note: 'Vaše střelby jsou jen v tomto prohlížeči, v tomto zařízení. Neexistuje žádný účet, takže kopii nemá nikdo jiný. Na telefonu najdete {file.save} v nabídce ⋮ vedle nadpisu.',
      see: 'soubor, jehož název končí na .shotbook.json.',
      pictures: [{ name: 'menu' }],
    },
    {
      text: 'Na druhém zařízení otevřete Shotbook, klepněte na {file.open} a vyberte ten soubor.',
      note: '**Soubor s více střelbami nahradí ty v zařízení,** proto je nejdřív uložte. Na telefonu, kde už střelby jsou, je i {file.open} v nabídce ⋮.',
      pictures: [{ name: 'transfer' }],
    },
    {
      text: 'Chcete uložit jen jednu střelbu? Klepněte na ⋮ vedle ní a pak na {session.saveFile}.',
      note: 'Na počítači je to šipka ↓ vedle ní. {file.open} přidá soubor s jednou střelbou k těm na druhém zařízení.',
      pictures: [{ name: 'session' }],
    },
    {
      text: 'Na iPhonu nebo iPadu si dejte Shotbook na plochu.',
      note: '**Safari může vaše střelby smazat, když Shotbook týden neotevřete.** U Shotbooku na ploše to nedělá. Otevřete Shotbook v Safari, klepněte na {install.action} nahoře (telefon se šipkou) nebo v části {nav.settings} a postupujte podle kroků. Na ploše je Shotbook na začátku prázdný, proto v něm otevřete svůj soubor.',
      pictures: [{ name: 'homeScreen' }],
    },
  ],
  more: {
    title: 'Dobré vědět',
    points: [
      '**Bez připojení?** Po první návštěvě se Shotbook otevře i bez připojení. Hledání zásahů na fotkách se načte jednou: samo, krátce po otevření Shotbooku, nebo s první fotkou.',
      '**Chcete někomu ukázat výsledek?** Otevřete skupinu, klepněte nahoře na ⋮ a pak na {result.picture}.',
      '**Na papír nebo do PDF:** otevřete střelbu, skupinu, porovnání nebo výsledky disciplíny a klepněte na {print}. U střelby a skupiny to může být v nabídce ⋮. V okně tisku můžete uložit i PDF. Shotbook na ploše iPhonu nebo iPadu tisknout neumí. Uložte tam soubor, otevřete ho v Safari nebo na počítači a vytiskněte ho odtud.',
      '**Fotky v souboru nejsou.** Zůstávají v zařízení, kterým jste je vyfotili.',
      '**Starší verze Shotbooku** nahradí všechny své střelby, i když je v souboru jen jedna. Nejdřív ji aktualizujte.',
    ],
  },
  trouble: [
    '{save.notSaved} **je nahoře.** Klepněte na {save.toFile}, než stránku zavřete.',
    '**Používáte anonymní okno nebo prohlížeč, který blokuje data webů.** Nic tam nezůstane. Než ho zavřete, uložte soubor.',
    '**Chcete smazat data prohlížeče.** Tím smažete i své střelby. Nejdřív uložte soubor.',
  ],
}
