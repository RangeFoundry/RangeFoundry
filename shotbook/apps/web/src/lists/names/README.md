# Names of ammunition, bullets, powders, primers, cases and optics

Names and weights only. No loads, charges, velocities, pictures or descriptions.
- `makers.json`: `id`, `name`, `aliases`. One id per firm, the same as in `../guns/makers.json`.
- `powders.json`: `id`, `makerId`, `name`, `aliases`. Black powder and its substitutes are in it too. `aliases` are other names of the one powder, such as one of the brand that sold it before; search reads them, no list shows them.
- `bullets.json`: `id`, `makerId`, `name`, `diameter`, `weight`, `form`. A lead ball may have no weight. A bullet without `diameter` has its calibre in the name.
- `form` is one of the short names below, the same as `bulletType` of the ammunition. It is left out where the maker does not say it.
- `primers.json`: `id`, `makerId`, `name`, `size`, `kind`. `size`: `small-rifle`, `large-rifle`, `small-pistol`, `large-pistol`, `50-bmg`, `shotgun-209`, `shotgun-410`, `percussion-…` for caps and `berdan-…` with the diameter. `kind`: `standard`, `magnum`, `match`, `magnum-match`, `military`; left out where the maker does not say it.
- `cases.json` holds two tables: `cases` (`id`, `makerId`, `line`, `cartridgeIds`, `primerSize`), one row for each maker, line, cartridge and size of primer, and `headStamps` (`id`, `makerId`), the makers of factory cases that shooters load again.
- `optics.json`: `id`, `makerId`, `name`, `type`, `clicks`. `type` is `scope`, `red-dot`, `diopter` or `iron`. `clicks` has one entry for each turret a sight is made with: `click` is the angle of one click in radians, `unit` the unit it is printed in (`MOA`, `mrad`, `mm / 100 m`, `cm / 100 m` or `in / 100 yd`), and `across` the angle of a click sideways where it differs. A sight with two entries is offered once for each. A sight without `clicks` has no known click. Diopters and iron sights never have any: their click depends on the sight length of the rifle.
- `ammunition-<type>.json`, one file each for rifle, pistol, revolver, rimfire, pellet and slug, holds two tables: `ammunition` (`id`, `makerId`, `name`, `type`) and `ammunitionVariants` (`ammunitionId`, `cartridgeId`, `bulletWeight`, `bulletType`, `headSizes`).
- Units: diameters and head sizes in metres, weights in kilograms, clicks in radians. An unknown field is left out. `cartridgeId` is an id of the cartridge catalogue; wadcutters stand under the plain cartridge with the type `WC`.
- Ids: small letters, digits and hyphens. Once released, an id is never changed or used for something else.
- A variant has no id of its own in the files. It is `ammunitionId-cartridgeId-<weight in milligrams, rounded>mg-<bulletType in small letters>`; a part whose field is missing is left out. With `headSizes` each size is one of its own, with `-<size in micrometres, rounded>um` at the end.
- The files of users hold these ids, so none may go. `test/released-ammunition.txt` has every id there ever was: add those of new variants. Where a change gives a variant another id, it lists the old one in its `formerIds` and stands in for it.
- To rebuild the check: build every variant id by that rule and make sure that no id comes twice in a table, that each `makerId`, `ammunitionId` and `cartridgeId` exists, that each product has a variant in the same file, and that no field is empty.

## Forms of bullets

- `FMJ`: full metal jacket, round nose or nose not said
- `FMJ-FN`: full metal jacket, flat nose or cone
- `FMJ-BT`: full metal jacket, boat tail
- `FMJ-SWC`: full metal jacket, semi-wadcutter
- `TMJ`: jacket or plating closed all round, base included; nose not said
- `SP`: soft point: lead showing at the tip
- `SP-FN`: soft point, flat nose
- `SP-RN`: soft point, round nose
- `SP-BT`: soft point, boat tail
- `SJSP`: semi-jacketed soft point
- `SJSP-FN`: semi-jacketed soft point, flat nose
- `HP`: hollow point or open tip
- `HP-FN`: hollow point, flat nose
- `HPBT`: hollow point or open tip, boat tail
- `JHP`: jacketed hollow point for handguns
- `SJHP`: semi-jacketed hollow point
- `PT`: polymer tip
- `MT`: metal tip
- `Solid`: made of one metal, or called solid by the maker
- `Solid-FN`: solid, flat nose
- `Solid-RN`: solid, round nose
- `FN`: flat nose, build not said
- `CPRN`: copper plated, round nose
- `CPFN`: copper plated, flat nose
- `CPHP`: copper plated, hollow point
- `LRN`: lead, round nose, also coated
- `LFN`: lead, flat nose, also coated
- `LHP`: lead, hollow point, also coated
- `LSP`: lead, pointed, also coated
- `TC`: cone with a flat tip, lead or plated
- `SWC`: semi-wadcutter, lead or plated
- `SWC-HP`: semi-wadcutter, hollow point
- `WC`: wadcutter, any base
- `RB`: round lead ball
- `Minié`: Minié bullet for muzzleloaders
- `Slug`: lead slug for shotgun shells
- `Sabot Slug`: slug in a sabot
