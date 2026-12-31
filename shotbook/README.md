# Shotbook by RangeFoundry

Shotbook is a logbook for sport shooters. Take a photo of your target, check the bullet holes the app marked, and it works out group size, score and velocity statistics. It also compares two setups and tells you whether the difference is larger than luck usually makes it.

<img src="apps/web/public/screenshots/phone-photo.png" width="260" alt="The holes marked on a photo of a target"> <img src="apps/web/public/screenshots/phone-compare.png" width="260" alt="Two groups compared: they differ in the CEP">

- It runs in the browser on a phone or a computer, installs as an app and works offline.
- Your sessions stay on your device. There is no account, and you can save everything to a file.
- It speaks English, German, French, Italian, Spanish, Czech, Polish and Swedish.
- It knows 295 target faces, 661 cartridges and 1926 disciplines, and you can add round targets, weapons, ammunition and disciplines of your own.
- Factory ammunition can be picked from a list. For your own weapons and ammunition you can copy from lists of guns, factory loads, bullets and powders, or type it all yourself.

In our test the hole model alone found 77 of 100 holes, and 71 of 100 marks were right. The search also asks a second model, which finds more holes and sets more wrong marks, all to check. You may see more or less, so check every mark.

You check the marks before they count. You can also tap or type each shot.

Shotbook is not affiliated with or endorsed by the C.I.P., SAAMI, the makers of cartridges, ammunition, bullets, powders and weapons or the federations.

## Start it

You need Node 26 and pnpm 12.

```sh
pnpm install
pnpm run build
pnpm --filter @rangefoundry/shotbook run dev
```

Open the address it prints. To try installing and offline use, run `preview` instead of `dev`.

## Folders

| Folder              | What                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `apps/web`          | [The app](apps/web/README.md)                                                                    |
| `apps/intake`       | [Receives photos that users share](apps/intake/README.md); not needed unless you turn sharing on |
| `apps/photo-page`   | [Builds a public page of those photos](apps/photo-page/README.md)                                |
| `apps/search-pages` | [Builds the pages for search engines](apps/search-pages/README.md)                               |
| `packages`          | The parts of the app, below                                                                      |

| Package                                                     | What                                               |
| ----------------------------------------------------------- | -------------------------------------------------- |
| [units](packages/units/README.md)                           | Convert units, read typed numbers                  |
| [statistics](packages/statistics/README.md)                 | Distributions, velocity statistics, curve fits     |
| [shot-groups](packages/shot-groups/README.md)               | Group size, ring scores, hit probability           |
| [session-model](packages/session-model/README.md)           | The data: sessions, groups, shots                  |
| [session-file](packages/session-file/README.md)             | Open and save files, CSV, autosave                 |
| [session-stats](packages/session-stats/README.md)           | Statistics of groups and sessions, comparison      |
| [session-compare](packages/session-compare/README.md)       | Pick and find what to compare                      |
| [velocity-import](packages/velocity-import/README.md)       | Read velocities from a chronograph's file          |
| [range-catalog](packages/range-catalog/README.md)           | Cartridges, target faces, disciplines, federations |
| [target-recognition](packages/target-recognition/README.md) | Find the target and the holes on a photo           |
| [photo-marks](packages/photo-marks/README.md)               | Edit the marked holes                              |
| [photo-sharing](packages/photo-sharing/README.md)           | Send and delete a shared photo                     |
| [photo-upload](packages/photo-upload/README.md)             | Check a shared photo                               |
| [svg-drawings](packages/svg-drawings/README.md)             | Drawings of cartridges, bullets and target faces   |
| [range-ui](packages/range-ui/README.md)                     | The React components                               |
| [locale-format](packages/locale-format/README.md)           | Numbers, units and dates in a language             |
| [texts](packages/texts/README.md)                           | The words on the screen                            |
| [guides](packages/guides/README.md)                         | The step-by-step help                              |
| [license-notices](packages/license-notices/README.md)       | The licenses of everything the build ships         |

Each release publishes the packages to npm under one version, all but `range-ui` and `guides`, which belong to the app. Values are in SI units (m, m/s, K) unless a README says otherwise.

## Checks

Build first: the other checks read the built packages.

```sh
pnpm run build
pnpm run typecheck
pnpm run lint
pnpm run biome       # formatting; pnpm run format fixes it
pnpm test
pnpm run knip        # unused code
pnpm run references  # paths out of this folder, vendor data in JSON files
typos                # spelling, from github.com/crate-ci/typos
pnpm --filter @rangefoundry/shotbook run size
pnpm --filter @rangefoundry/shotbook exec playwright install chromium webkit
pnpm --filter @rangefoundry/shotbook run e2e
```

`playwright install` deletes browser versions that no Playwright on your machine is known to use. Add `--no-remove` to keep them.

When a browser test fails on GitHub and not on your machine, repeat it in a Linux container before you look for the cause: in a fresh clone inside `mcr.microsoft.com/playwright:v<version>-noble`, with the version of `@playwright/test` in `apps/web/package.json`, and with the font that the `e2e` job of the GitHub workflow sets up.

To check the formatting of what you commit, run `git config core.hooksPath shotbook/hooks` once at the top of the repository.

## License

[AGPL-3.0-or-later](LICENSES/AGPL-3.0-or-later.txt), the catalogue data and the hole model included. Exceptions:

- The font in `apps/web/src/fonts` is [OFL-1.1](LICENSES/OFL-1.1.txt).
- Part of the gun list in `apps/web/src/lists/guns` comes from the [Référentiel Général des Armes](https://www.data.gouv.fr/datasets/referentiel-general-des-armes) of the French Ministère de l'intérieur, last updated 20 November 2026, selected and changed: [Licence Ouverte 1.0](LICENSES/LicenseRef-Licence-Ouverte-1.0.txt).
- The Shotbook icon and wordmark in `apps/web/public/brand` are [not openly licensed](LICENSES/LicenseRef-Brand.txt).
- The license texts in `packages/license-notices/texts` [belong to their authors](LICENSES/LicenseRef-License-Texts.txt).

`REUSE.toml` lists the folders. The built app holds code of others too: the build writes all licenses to `licenses.txt`, and Settings shows them.
