# Public photo page

Builds a page of the photos that users shared, as plain files without scripts, in English and German. You need it only when you run the [upload Worker](../intake/README.md).

A photo is shown only when all of this holds:

- Its sender allowed it (`publicOk`).
- You approved it in `approved.txt`.
- It has no marker in `deleted/`.
- It passes the checks of [`photo-upload`](../../packages/photo-upload/README.md).

The page shows the hole marks, the target face, the number of shots, the bullet diameter, the month and, when given, the sender's name. It holds no photo id.

## Build

1. Download `inbox/` and `deleted/` from the bucket into one folder. **Download `deleted/` anew each time**, or a deleted photo comes back. If the bucket has none, make an empty `deleted/`.
2. Run this in `shotbook/`:

   ```sh
   pnpm install && pnpm run build
   export VITE_IMPRINT_NAME='<the name the app is built with>'
   export IMPRINT_URL='https://<address of the app>/#/imprint'
   node apps/photo-page/src/index.ts <download folder> <page folder>
   ```

3. Open `review.html` in the download folder. Leave out faces, number plates, places and names of others. Copy the line below each photo you approve into `approved.txt` in the same folder.
4. Run the command again. It prints what it left out and why, and the commands that publish the page. It publishes nothing itself.

A line in `approved.txt` holds a hash, so a photo that changes later waits for you again. Remove a line to take a photo off the page.

## Publish

The printed `rclone sync` makes the public place equal to the page folder: **it deletes everything else there.**

- Use a bucket of its own, never the one of the uploads, and credentials that can write only there.
- Run it with `--dry-run` first and read what it would delete. The real command stops after five deletes. Raise that number only when the dry run was right.
- Publish only after a run that ended with the printed commands. One that broke off may leave deleted photos in the folder.
- Build and publish at least once a month. A deleted photo stays public until then.

A git host keeps old photos in its history. If you use one, publish from a new repository each time.

License: AGPL-3.0-or-later
