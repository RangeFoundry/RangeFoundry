# @rangefoundry/photo-sharing

Sends a target photo with its marks to the [upload Worker](../../apps/intake/README.md) and deletes it again. It keeps the list of shared photos in the browser, each with the secret that deletes it.

```js
import { createSharing, sharedStore } from '@rangefoundry/photo-sharing'

const sharing = createSharing({
  url: 'https://intake.example',
  store: sharedStore(),
  token: async () => 'a fresh token of the bot check',
  online: () => navigator.onLine,
})
await sharing.retryDeletes()
sharing.now().photos // []
```

- `add` stores a photo and sends nothing. Only `send` sends.
- A delete that did not get through is kept, and `retryDeletes` asks again.
- Without a `url` the list can be read, but nothing is sent or deleted. With `off: true` only deletes go out.
- `uploadBody` returns nothing for a photo without a yes to the rights.

It needs a browser (IndexedDB). It asks the user nothing and shows nothing: the app does.

License: AGPL-3.0-or-later
