import type { Guide } from '../index.ts'

export const data: Guide = {
  result: 'Vaše střelby jsou v souboru a můžete si je vzít na jiné zařízení.',
  steps: [
    {
      text: 'Vaše střelby jsou v tomto prohlížeči, v tomto zařízení. Neexistuje žádný účet, takže kopii nemá nikdo jiný.',
    },
    {
      text: 'Otevřete {nav.sessions} a klepněte na {file.save}. Na telefonu je to v nabídce ⋮ vedle nadpisu. Udělejte to po každém dni na střelnici.',
      see: 'soubor, jehož název končí na .shotbook.json.',
    },
    {
      text: 'Na druhém zařízení otevřete Shotbook, klepněte na {file.open} a vyberte ten soubor. Na telefonu, kde už střelby jsou, je to také v nabídce ⋮. **Soubor s více střelbami nahradí ty v zařízení,** proto je nejdřív uložte.',
    },
    {
      text: 'Pro jedinou střelbu klepněte na ⋮ vedle ní a pak na {session.saveFile}. Na počítači je to šipka ↓ vedle ní. {file.open} přidá soubor s jednou střelbou k těm na druhém zařízení.',
    },
    {
      text: 'Na iPhonu nebo iPadu si dejte Shotbook na plochu: v Safari klepněte na „Sdílet“ a pak na „Přidat na plochu“. **Safari může vaše střelby smazat, když týden nepřijdete.** U aplikace na ploše to nedělá. Ta je na začátku prázdná, proto v ní otevřete svůj soubor.',
    },
  ],
  more: {
    title: 'Dobré vědět',
    points: [
      '**Bez připojení:** po první návštěvě se Shotbook otevře i bez připojení. Hledání zásahů na fotkách se načte jednou: samo, krátce po otevření aplikace, nebo s první fotkou.',
      '**Chcete někomu ukázat výsledek?** Otevřete skupinu, klepněte nahoře na ⋮ a pak na {result.picture}.',
      '**Fotky v souboru nejsou.** Zůstávají v zařízení, kterým jste je vyfotili.',
      '**Starší Shotbook** nahradí všechny své střelby, i souborem s jedinou střelbou. Nejdřív ho aktualizujte.',
    ],
  },
  trouble: [
    '**Nahoře je** {save.notSaved}**:** klepněte na {save.toFile}, než stránku zavřete.',
    '**Anonymní okno nebo prohlížeč, který blokuje data webů,** nic neuchová. Než ho zavřete, uložte soubor.',
    '**Mažete data prohlížeče:** tím smažete i své střelby. Nejdřív uložte soubor.',
  ],
}
