# @rangefoundry/shotbook-texts

The words on the screen in eight languages: English, German, French, Italian, Spanish, Czech, Polish and Swedish.

```js
import { loadTranslate } from '@rangefoundry/shotbook-texts'

const t = await loadTranslate('de')
t('count.shots', { n: 5 }) // '5 Schüsse'
```

- `src/text-en.ts` is the source. The type check fails when another language lacks a text or a placeholder.
- A text that counts has one form per plural category of its language.
- The English texts on sharing and on compared values are in files of their own, to keep the first screen small. Code that shows them first calls `addEnglish(enSharing)` or `addEnglish(enCompare)`. `enSharing` comes from `@rangefoundry/shotbook-texts/sharing-texts`.
- `src/privacy-<language>.ts` have the privacy policy, which only its own page loads: `@rangefoundry/shotbook-texts/privacy`. The German one counts. When you change what it says, change it in all languages and raise `privacyDate`.
- `src/imprint.ts` has the sentence on what the imprint covers, which only that page loads: `@rangefoundry/shotbook-texts/imprint`.
- [`glossary/`](glossary/) has the shooting terms of each language with their sources. Unsure terms are marked.

The longer help texts are in [`guides`](../guides/README.md).

License: AGPL-3.0-or-later
