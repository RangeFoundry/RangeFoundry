# @rangefoundry/shotbook-guides

The seven step-by-step guides of the app in eight languages, as plain data. A website can show the same texts.

```js
import { guides, textParts } from '@rangefoundry/shotbook-guides'
import { english } from '@rangefoundry/shotbook-texts'

textParts(guides.en.guides.first.steps[0].text, english)
// [{ kind: 'plain', text: 'Open ' }, { kind: 'app', text: 'Sessions' }, ...]
```

To change a guide, edit `src/<language>/<id>.ts` in all languages:

- `**` marks bold words.
- Never type a word of the app. `{nav.sessions}` stands for the text with that key, `{photo.addShots 5}` for one that counts.
- Where a button shows only a sign, name the sign too.
- Use the shooting terms of the [glossaries](../texts/glossary/).
- `test/numbers.test.ts` works out the numbers in `numbers` and `compare`.

It draws nothing. Pictures are only named, and the app draws them.

License: AGPL-3.0-or-later
