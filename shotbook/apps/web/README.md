# Shotbook app

A single-page app, made for phones first: React, TanStack Router with hash addresses, Mantine. What each screen does is in the guides the app shows, in [`packages/guides`](../../packages/guides/README.md). When you change a screen, change its guide too.

```sh
pnpm run dev      # after one `pnpm run build` in shotbook/
pnpm run build
pnpm run preview  # the build, on port 4173
pnpm test
pnpm run e2e      # Playwright on the build: phone and desktop, WCAG 2.2 AA; sharing in WebKit too
pnpm run size     # the first screen may load 235 kB of JavaScript, gzip
```

Several `pnpm run e2e` can run at once, in one checkout too: each starts its own servers on free ports and keeps its results in a folder of its own below `test-results`, until a later run deletes them. `PORT=4600 pnpm run e2e` uses that port and the next one, and stops when one of them is taken.

`PROBE=1 pnpm run e2e example` runs a probe in place of the tests: it shows what the app does with a file and a drawn photo, and takes pictures. For a case of your own, copy [`e2e/example.probe.ts`](e2e/example.probe.ts).

## Build values

All are optional. Set them in the environment or in `.env.local`, which git ignores.

| Variable                                                          | Value                                                                         |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `VITE_INTAKE_URL`                                                 | The https origin of the [upload Worker](../intake/README.md)                  |
| `VITE_BOT_CHECK_KEY`                                              | The public site key of its bot check, Cloudflare Turnstile                    |
| `VITE_SHARING_OFF`                                                | `1` stops sending; users can still delete what they shared                    |
| `VITE_IMPRINT_NAME`, `VITE_IMPRINT_ADDRESS`, `VITE_IMPRINT_EMAIL` | Who runs this copy of the app: imprint and privacy policy; needed for sharing |
| `VITE_IMPRINT_PHONE`, `VITE_IMPRINT_BUSINESS_ID`                  | Shown when set                                                                |
| `VITE_SOURCE_COMMIT`                                              | The commit that is built: Settings links to its source, else to `main`        |

**The privacy policy is written for one operator:** hosted on GitHub Pages, email with Proton and Hetzner, own pages at GitHub, Discord and YouTube, data protection authority of Rhineland-Palatinate. If any of this differs for your copy, change these before you set the imprint:

- the `src/privacy-<language>.ts` of [`packages/texts`](../../packages/texts/README.md)
- for another authority also its name and address in `src/privacy.ts` there, and its link, `authorityUrl`, in `src/routes/privacy.tsx` here
- what the imprint covers, in `src/imprint.ts` of `packages/texts`

The policy also says that the app sets no cookie and loads nothing from other servers; `e2e/privacy.spec.ts` checks that.

**Sharing photos is off until the first two are set.** Without them the app offers no sharing and sends nothing. The build stops when only one of the two is set, or when a needed part of the imprint is missing.

- Before you switch sharing on, complete the privacy policy: it does not yet say all the law asks about shared photos and the bot check, and sections 3 and 4 say that nothing is loaded from other servers, that there are no cookies and that nothing stored is sent.
- To end sharing, set `VITE_SHARING_OFF=1` and keep the other values. Without the address nobody can delete a photo any more, and the app promised that they can.
- `VITE_IMPRINT_NAME` goes with each photo as the one who gets the rights. The Worker takes only the name in its `RIGHTS_TO`, so change both together. Photos that wait with the old name are refused and stay on the device.
- `consent/<version>.json` holds the texts a user agreed to, in every language. When one changes, raise `consentVersion` in `src/share/consent.ts` and run the tests, which write the new file. Never edit the file of a released version.

## Decisions

| Rule                                                                      | Why                                                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| A suggested cartridge, face, distance or discipline counts once confirmed | A wrong guess would give a wrong score without a word                                                             |
| Exception: on a sheet of several bulls, a recognised face counts at once  | Otherwise shots on different bulls would be one huge group; the screen says so                                    |
| The photo search only proposes marks                                      | It misses holes; unsure marks need a yes, and a new search never undoes what the user did                         |
| The app asks before it saves shots by a guessed scale or face             | Every size depends on it                                                                                          |
| Velocities belong to the group, not to a shot                             | A chronograph misses shots, so the two counts differ                                                              |
| Session details save at each change, without a form library               | A second copy of the values would have to keep in step with the autosave                                          |
| Two sets of sessions are never merged                                     | Opening a file replaces the sessions, after a question when they may be in no file; a file of one session adds it |
| A shared discipline or target is whole in its link, after the `#`         | No server, no account, and a browser sends that part to nobody; the reader of files checks it (`entry-link.ts`)   |
| Photos are never in the session file                                      | They stay on the device unless the user shares one                                                                |

## Traps

**First load**

- The other screens, the languages but English, the catalogue and the file reader load after the first screen. One static import of them, or `Select.extend` in `src/theme.ts`, pulls them back in. `pnpm run size` shows it.
- The file validator has an `import()` of its own (`readerPartsFirst` in `vite.config.ts`). Otherwise WebKit does not load it again after a failure.

**Storage**

- Use `localStorage` only through `src/stored.ts`. With site data blocked, each access throws.
- A tab never overwrites what another tab stored. It shows "Not saved" and offers a file.
- A stored copy that cannot be read is never overwritten without a question.
- A photo is written or deleted only after the sessions with that change are stored (`src/photos.ts`).
- Ids repeat between files. A photo belongs to a group only if one of its shots is, or was, at the same place.
- On an iPhone, the Home Screen app has a storage of its own. Sessions from Safari have to be moved in a file.

**Offline**

- Installing and working offline need https or localhost.
- The build writes `sw.js` from `service-worker.js` with the list of its files. A new version takes over at the next start.
- The hole model, a second one for what it misses (0.8 MB each) and the engine that runs both (9 kB) are not in that list. They load in the background once the app itself is on the device and idle, or when a photo entry first opens. With a data saver on or over a 2G connection only the photo entry loads them. They have a cache of their own, so an app update loads them again only when they changed: then it brings them along. If that fails, the update goes on, and the next start with a connection loads them.
- A search waits 10 seconds for both models. With only the first it searches without the second, and does not say so. Without the first a simpler search answers, and the screen says so.

**Printing**

- `src/PrintSheet.tsx` takes the place of the screen on paper. It is drawn in `beforeprint`, which waits for nothing, so it loads once a session, a group or a comparison is on the screen.
- `src/PrintRecord.tsx` does the same for the pages and lists of the Library, with every row and nothing folded. Guides, legal texts and the list of sessions print as they are, with `src/print-screen.css`. All share the margins and the foot of `src/print-page.tsx`.
- In a Home Screen app on an iPhone, `window.print()` does nothing and says nothing: the app shows no Print there.
- Only Chromium puts our page numbers in the margins. Firefox and Safari print a head of their own.

**Touch**

- A finger that moves at once on the target scrolls the page. One that rests gets a magnifier and sets a shot. Holes overlap, so only a finger that lifts without sliding opens the shot below it.
- A second finger, or turning the phone, drops what the first one began.
- Text fields need at least 16 px, or iOS zooms in.
- What a finger presses is at least 44 px, set in px so that small text does not shrink it. Mantine turns a number into rem: write `calc(44px)`.
- A phone held sideways has the five places in the header: `useLow` in `src/layout.ts`.
- `app.css` and `useGroupLayout` in `src/layout.ts` hold the same media queries. Change both.

**Errors**

- `src/ErrorPage.tsx` reads the stored sessions itself and offers them as a download, so it works when the rest does not.
- If the first files do not load at all, the page stays blank.

**Licenses**

- The build stops when a package it ships has no license text or one that does not go with the AGPL. [`license-notices`](../../packages/license-notices/README.md#when-it-stops-the-build) says what to do.
- `pnpm run dev` writes no `licenses.txt`, so the screen says there that it did not load.

## Pictures

`node scripts/icons.ts` draws the app icons from the icon in `public/brand`. `node scripts/screenshots.ts <address of the preview>` takes the pictures in `public/screenshots` from invented sessions. The browser's install dialog and the main README show them. `node scripts/preview.ts <address of the preview>` takes `public/screenshots/preview.png`, which a shared link to the app shows; `index.html` names it by its whole address, so a copy of the app elsewhere needs its own address there. `node scripts/example.ts` draws the example target of the first screen, `public/example/target.jpg`.

License: AGPL-3.0-or-later; `public/brand` is not openly licensed.
