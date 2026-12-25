# Upload Worker

Receives the target photos that users share, with the marked holes, and deletes them when a user asks. The app uses it only when it is built with `VITE_INTAKE_URL` and `VITE_BOT_CHECK_KEY` (see [the app](../web/README.md#build-values)). Without these two you do not need this folder.

It is a Cloudflare Worker that keeps the files in an R2 bucket in the EU. There are no accounts: whoever has a photo's id and delete secret can delete it.

## Try it on your machine

Run `pnpm install` and `pnpm run build` in `shotbook/` once. Then, in this folder:

```sh
cp .dev.vars.example .dev.vars
pnpm test
pnpm run dev  # runs until you stop it
```

This needs no account. `dev` asks the real bot check with its public test key; the tests use a stand-in.

## Set it up

Run the commands in this folder.

1. Create a Cloudflare Turnstile widget for the hostnames of the app. It is the bot check. It gives the site key, which is the app's `VITE_BOT_CHECK_KEY`, and the secret for step 4.
2. In `wrangler.jsonc`, replace the placeholders: the app's origins, the hostnames of the bot check, the bucket name, and `RIGHTS_TO`, which has to be exactly the app's `VITE_IMPRINT_NAME`. Add your own domain under `routes`, with `custom_domain` set to `true`, and set `workers_dev` to `false`.
3. Create the bucket. Its location cannot be changed later. Keep public access to it off.

   ```sh
   pnpm exec wrangler r2 bucket create <name> --jurisdiction eu
   pnpm exec wrangler r2 bucket lifecycle add <name> senders senders/ --expire-days 1 --jurisdiction eu
   ```

   The rule deletes the daily counts. **Keep it at 1 day:** the app promises that they are gone after about two days.

4. Store the secret with `pnpm exec wrangler secret put TURNSTILE_SECRET`. It offers to create the Worker: say yes. Never commit the secret.
5. Add a rate limiting rule for the domain. The Worker's own limits do not stop a flood from using up the daily requests of a free plan, and then deletes fail too.
6. Run `pnpm exec wrangler deploy`. It fails while the secret is missing.

**Fetch the `deleted/` markers at least once a month** and remove your copies of those photos. The app promises that a deleted photo leaves the training photos within 30 days.

## Requests

| Request               | Does                                                                  |
| --------------------- | --------------------------------------------------------------------- |
| `POST /photos/<id>`   | Stores a photo and its marks; 201                                     |
| `DELETE /photos/<id>` | Deletes both; 204, also when asked again or before the upload arrived |

Both need `Origin`, `Turnstile-Token` with a fresh token of the bot check, and `Authorization: Bearer <delete secret>`. The app makes the id and the secret with `crypto.randomUUID()`. An id is never used twice.

The body of an upload is the marks as JSON on one line, a newline, then the photo:

```js
new Blob([JSON.stringify(marks), '\n', photo])
```

The photo is a JPEG of at most 4 MB and 2000 px, the marks are at most 64 KB. [`photo-upload`](../../packages/photo-upload/README.md) checks both. The Worker removes metadata and color profiles itself, whatever the app sent.

Some fields of the marks say what the user agreed to:

| Field                               | Holds                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `ownPhoto`                          | Has to be `true`: the user took the photo and owns the rights              |
| `publicOk`                          | Whether the photo may be on the public page; `false` still allows training |
| `submittedBy`                       | The name the user typed, if any                                            |
| `rightsTo`                          | The name in the consent text; has to be `RIGHTS_TO`                        |
| `consentVersion`, `consentLanguage` | Which text the user read, in `../web/consent/<version>.json`               |
| `receivedAt`                        | When the photo came (UTC), set by the Worker                               |

**`submittedBy` is text from a stranger and may hold HTML.** Escape it wherever you show it.

A refusal is `{ "error": "<code>" }`, checked in this order:

| Code                                                 | Status   | Why                                                                              |
| ---------------------------------------------------- | -------- | -------------------------------------------------------------------------------- |
| `origin`                                             | 403      | Not sent by the app's own page                                                   |
| `not-found`                                          | 404      | No such address; on a delete, a wrong secret                                     |
| `bad-id`                                             | 400      | The id or the secret is not a random UUID                                        |
| `no-size`, `too-large`                               | 411, 413 | The size is missing or over the limit                                            |
| `too-many`                                           | 429      | Over 5 uploads or 5 deletes a minute from one network, or two at the same moment |
| `bot-check`                                          | 403      | The bot check failed                                                             |
| `bad-body`, `bad-marks`, `not-jpeg`, `size-mismatch` | 400, 415 | The content is not as described                                                  |
| `rights-to`                                          | 403      | Another name than `RIGHTS_TO`                                                    |
| `full`                                               | 503      | The inbox lists 1000 files, which is 500 photos                                  |
| `daily-limit`                                        | 429      | 50 uploads today from one network; deletes of unknown ids count too              |
| `id-taken`                                           | 409      | The photo is stored already: an earlier try did arrive                           |
| `deleted`                                            | 410      | The id was deleted                                                               |
| `try-later`                                          | 500, 503 | Something failed on the server                                                   |

## Bucket

| Key                                             | Holds                                                           |
| ----------------------------------------------- | --------------------------------------------------------------- |
| `inbox/<id>/photo.jpg`, `inbox/<id>/marks.json` | A photo and its marks; marks alone are an upload that broke off |
| `ids/<id>`                                      | The hash of the delete secret; keep it for a later delete       |
| `deleted/<id>`                                  | An empty marker: remove your copies of this photo               |
| `senders/<day>/<hash>`                          | How much one network sent that day                              |

No IP address is stored, and the request logs are off. The hash of a sender changes each day and names no photo.

License: AGPL-3.0-or-later
