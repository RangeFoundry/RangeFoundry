# Guns, makers and barrels

Names, types, cartridges and barrel lengths only. No pictures, descriptions, serial numbers or building instructions.

- `makers.json` holds the table `makers`: `id`, `name`, `aliases`. One id per firm. Where a firm also makes ammunition, bullets or powders, it has the same id there.
- `guns.json` holds two tables:
  - `guns`: `id`, `makerId`, `name`, `type`, `action`, `aliases`, `discontinued`, `common`.
  - `gunVariants`: `id`, `gunId`, `name`, `cartridgeIds`, `barrelLength`, `click`. One row per barrel length, with every cartridge known for it.
- `type`: `pistol`, `revolver`, `rifle`, `air-pistol`, `air-rifle`, `shotgun`. It follows how the gun is built: without a shoulder stock a pistol, with one a rifle.
- `action`, rifles only: `bolt`, `straight-pull`, `semi-auto`, `lever`, `single-shot`, `other`.
- Units: lengths in metres, `click` (one click of the sight) in radians. `cartridgeIds` are ids of the cartridge catalogue; air guns have `4-5-mm-diabolo` or `5-5-mm-diabolo`.
- An unknown field is left out. A gun may have no variant, and a variant no barrel length or no cartridge. Show no empty fields; the user adds what is missing. A gun without `discontinued` may still be out of production.
- Ids: small letters, digits and hyphens. Once released, an id is never changed or used for something else.
- Search: look in the maker's name and aliases and the gun's name and aliases. Ignore capitals, spaces, dashes and other signs, and treat `ä` like `ae` and `a`. Put guns with `common: true` first.
- To check the files: no id comes twice in a table, each `makerId`, `gunId` and cartridge id exists, and no field is empty.
