# @rangefoundry/photo-upload

The rules for a shared photo and its marks. The app checks them before it sends, the [upload Worker](../../apps/intake/README.md) when it receives.

```js
import { cleanJpeg, cleanName, isMarks } from '@rangefoundry/photo-upload'

cleanJpeg(new Uint8Array([1, 2])) // undefined: no JPEG
isMarks({ version: 1 }) // false: fields are missing
cleanName('  Erika ') // 'Erika'
```

- `isMarks` refuses fields it does not know.
- `cleanJpeg` keeps only what a decoder needs: EXIF, comments, thumbnails and color profiles go.
- `cleanName` removes invisible characters, not HTML. Whoever shows a name has to escape it.

It does not look at what the photo shows.

License: AGPL-3.0-or-later
