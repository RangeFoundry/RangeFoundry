# Names of ammunition, bullets and powders

Names and weights only. No loads, charges, velocities, pictures or descriptions.
- `makers.json`: `id`, `name`, `aliases`. `bullets.json`: `id`, `makerId`, `name`, `diameter`, `weight`. `powders.json`: `id`, `makerId`, `name`.
- `ammunition-<type>.json`, one file each for rifle, pistol, revolver, rimfire, pellet and slug, holds two tables: `ammunition` (`id`, `makerId`, `name`, `type`) and `ammunitionVariants` (`ammunitionId`, `cartridgeId`, `bulletWeight`, `bulletType`, `headSizes`).
- Units: diameters and head sizes in metres, weights in kilograms. An unknown field is left out. `cartridgeId` is an id of the cartridge catalogue; wadcutters stand under the plain cartridge with the type `WC`.
- Ids: small letters, digits and hyphens. Once released, an id is never changed or used for something else.
- A variant has no id of its own. It is `ammunitionId-cartridgeId-<weight in milligrams, rounded>mg-<bulletType in small letters>`; a part whose field is missing is left out.
- To rebuild the check: build every variant id by that rule and make sure that no id comes twice in a table, that each `makerId`, `ammunitionId` and `cartridgeId` exists, that each product has a variant in the same file, and that no field is empty.
