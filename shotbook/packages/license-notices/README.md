# @rangefoundry/license-notices

A Vite plugin that writes the licenses of everything a build ships into one file: npm packages on the page and in workers, files such as WebAssembly, fonts, and the code Vite adds itself. The list comes from what the bundler used.

```js
import { licenseNotices } from '@rangefoundry/license-notices'

export default {
  plugins: [
    licenseNotices({
      fileName: 'licenses.txt',
      own: [{ name: 'My app', license: 'AGPL-3.0-or-later', copyright: ['Copyright (c) 2026 Me'], text: '…' }],
      // a font in this repository, by the start of its path
      files: { 'src/fonts/inter': { name: 'Inter', license: 'OFL-1.1', text: '…' } },
    }),
  ],
}
```

For another bundler, `noticesFor(paths)` finds the packages of source files and `noticesText` writes the file.

## When it stops the build

| Message                                      | Do                                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| no license text                              | Look in the repository of the package. Put the text into `texts/<package>/` and name it as `textFile` in a `contents.json` there |
| the license is not known to go with the AGPL | Read it. If it does, add its SPDX id to `goesWithAgpl` in `src/notice.ts`. If not, the package cannot ship                       |
| no copyright line                            | Look for one in the source files of the package. It needs a `textFile` that starts with it                                       |
| no notice for the font                       | Add it to `files`                                                                                                                |
| … holds a font as text                       | Keep fonts out with `build.assetsInlineLimit`, so that they stay files with a name                                               |
| nobody knows which package … comes from      | The bundler added code of its own. Add its package to `fileOf` in `src/index.ts`                                                 |

It notices files in this repository that others made only when they are fonts. Name any other file in `files` when you add it.

It finds the packages behind a style sheet with a PostCSS plugin of its own, which takes the place of a PostCSS config file. It does not see an image that a style sheet holds as text, nor anything in CSS when `css.transformer` is `lightningcss`.

## What a package holds beyond its own license

`texts/<package>/contents.json` lists parts by others that the package does not name, with their license texts copied from their repositories.

**@tanstack/router-core** holds a rewrite of qss, which it names only in its source.

**vite** adds a small script to the page that comes from es-module-shims, and the runtime helpers of Rolldown, which match those of esbuild. The end of its license file covers what Vite needs to build, which does not ship.

License: code AGPL-3.0-or-later; the texts in `texts/` belong to their authors
