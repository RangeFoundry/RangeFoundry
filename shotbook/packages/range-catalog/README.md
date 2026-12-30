# @rangefoundry/range-catalog

Cartridges, target faces, disciplines and federations as JSON, with search and filters.

```js
import * as catalog from '@rangefoundry/range-catalog'

const cartridges = await catalog.loadCartridges()
catalog.search(cartridges, '308 win')[0].name // '308 Win.'

const faces = await catalog.loadTargetFaces()
const disciplines = await catalog.loadDisciplines()
const rules = await catalog.loadCartridgeRules()
catalog.fits('cartridgeId', { disciplineId: 'issf-50m-rifle-prone' }, [], { cartridges, faces, disciplines, rules })
// [{ reason: 'rules', by: ['disciplineId'], values: ['22-long-rifle'] }]
```

| Kind            | Records | File in `src/data`     | gzip     |
| --------------- | ------- | ---------------------- | -------- |
| Cartridges      | 661     | `cartridges.json`      | 36.6 KiB |
| Cartridge rules | 587     | `cartridge-rules.json` | 30.3 KiB |
| Target faces    | 295     | `target-faces.json`    | 62.6 KiB |
| Disciplines     | 1926    | `disciplines.json`     | 58.3 KiB |
| Federations     | 85      | `federations.json`     | 4.6 KiB  |

Each file loads when it is first asked for. Lengths are in mm, not SI.

It holds no products, prices or loads, and no makers but in the names of cartridges. The only links are the websites and rules pages of the federations; a test refuses any other.

## Search

Every word has to be found, in any order. Case, accents, spaces and "mm" do not matter: `9para` finds 9 mm Para. A point may stand for a hyphen (`30.06`), and `ae` for `ä`. Names with the words side by side come first, then common cartridges, then names with them as whole words: `Kombi` lists "25 m Kombi" before "Kombinationswettbewerb". Where the app says how near a federation is to the user, that comes before whole words: a German part of a word does not lose to a foreign name.

Words the catalogue has no name for, such as `Dreistellung` or `PPC`, are in `otherWords` of `search.ts`. When nothing matches, a word of five letters or more may have one wrong letter: `Lugar` finds 9 mm Luger.

An alias may name another load for the same chamber: `5,56 x 45` finds 223 Rem.

## Faces of the user's own

`ownTargetFace` makes a record like those of the catalogue from a round face the user entered, whose lengths are in m. `isOwnFace` tells it from the others, and `equalRings` works out rings in equal steps.

## What the rules allow

- `allows(rule, cartridge)` is true only when the limit was read in a rule book (`read`) and no condition is open.
- `excludes(rule, cartridge)` is true only when the rule clearly asks for another cartridge or leaves this one out by name. Between the two, read the rule book.
- `objectionTo(rule, cartridge)` says what to tell the user where a rule that was read excludes it: `calibre` when the cartridge lies outside the stated calibre, else `cartridge`.
- `disciplinesFor(cartridge, catalogue)` lists the disciplines that go with a cartridge and says for each whether the rules allow it. Those without a rule are left out, unless their name holds the cartridge.
- Where a rule asks for certain guns (`original`, `converted` or `gun`), a cartridge with an `origin` goes with it only by name: those are mostly service and historic arms, and its size alone does not tell that they shoot it. Nothing is said against it.
- `cases` on a rule says which cartridges with an `origin` go with it by their size: with `factory` no wildcat, also where the book asks for guns made in series, with `listed` only those of SAAMI, with `cip` none, as the book goes by the tables of C.I.P. The rest go with it only by name, and their case length is not held against them. With `unread` nobody has read which cases the book asks for: those with an `origin` are not called allowed.
- `fits` proposes cartridges, faces, disciplines or distances for what is already set, best first, each with its reason. A cartridge the chosen discipline covers keeps `rules` or `limits` as its reason, also when it was shot before.

## Change the data

- **Cartridge dimensions:** never by hand. `pnpm run extract <records folder> cartridges` copies them from the records of a catalogue, which are not published, and keeps the names and marks set here. A shoulder that a sheet lists point by point is in `scripts/extract.ts`.
- **Cartridges C.I.P. does not list:** `origin` says whether the sizes are from SAAMI, a maker or a wildcat, what they were read from and which are estimates. Without `origin` they are from C.I.P., which comes first: one it lists gets no second set of sizes. [SOURCES.md](SOURCES.md) names the documents. A record without a sheet, such as `9-mm-largo`, is only a name.
- **Everything else:** by hand, from the rule books. Do not run `extract` for the other kinds: it would undo corrections.
- A cartridge rule names the edition, date and pages it was read from in `read`. That is the federation's own book, or the ISSF rules where the federation shoots an ISSF event by them; `rule` names which. Without `read`, nobody has read the limit in the book that applies.
- The faces with `bds-z` in their id were compared with the BDS target book (Sporthandbuch, part Z, 27 June 2025, edited 30 June 2025), pages Z-2, Z-4, Z-6, Z-8, Z-9 and Z-18 to Z-21: the number in the id is the page. A `fill` of `white` in the black is a light centre the book draws. Which event uses Z9 is in its appendix 1 (page Z-22) and in the rules of 30 June 2026, handguns K 3.04 and K 4.04 and long guns L 7.04.
- No id goes away: saved sessions point to it. When a discipline moves to another face, the old face keeps the event, and where the rings or the sheet differ the discipline names the old target in `earlier`, so that a saved group keeps its score.
- A discipline with `hidden` is not offered when choosing. It stood for several disciplines at once, which now have their own entries. A session that has it still shows it. `exactFor(id, disciplines)` gives those entries: the same federation, one of its numbers, and the same faces and events, so that no ring changes.
- `tenths` on a discipline means that its rule book counts tenths. Without it whole rings count, also where the book does not settle it. `decimal` on a face only means that tenths can be worked out there.
- A `rule` of `cover` on a ring or the inner ten: it counts only where the hole covers it. An inner ten without a `rule` is read as the event reads the rings.
- `shotsPerBull` is set only where the book states it for the sheet itself. Other events may use the same sheet.
- `issf` on a federation: it is on the ISSF's own list of [member federations](https://www.issf-sports.org/issf/organisation/member-federations), read on 27 December 2026. For Australia, Bosnia and Herzegovina, Estonia, Hungary, New Zealand, South Africa and the United Kingdom the catalogue has other federations, not the member.
- `names` on a face is what the rule book of a national federation calls it, by language. `faceIn` gives a face under its name in a language and keeps the others for the search. Without an entry the `name` stays. Read on 27 December 2026:
  - German: number and use from the [DSB Sportordnung](https://dsb.de/fileadmin/dsb/sportordnung/), as of 1 January 2027, part 0, pages 63 to 70. The rings of the ISSF faces are those of its Nr. 1, 3, 4, 5, 7 and 10. The two moving targets have no German name, as Nr. 12 and Nr. 13 are faces of their own here. BDS and BDMP faces have the names and numbers of their books in `name`.
  - French: [FFTir, Règles techniques ISSF](https://www.fftir.org/reglements-sportifs/), 20 October 2026, 6.3.4.1 to 6.3.4.8, pages 17 to 24.
  - Spanish: [RFEDETO, Reglamento Técnico General](https://www.tirolimpico.org/normativa/normativa-precicion), 19 October 2026, 6.3.4.1 to 6.3.4.8, pages 192 to 199.
  - Swedish: [SvSF, ISSF-reglemente, chapter 6](https://www.skyttesport.se/taevlingsverksamhet/reglementen/), 19 October 2026, 6.3.4.1 to 6.3.4.8, pages 187 to 195.
  - Czech: [ČSS, technical rules for all disciplines](https://www.shooting.cz/cs/pravidla/pravidla-issf), 1 January 2026, 6.3.4.1 to 6.3.4.8, pages 14 to 21 of the PDF.
  - Polish: [PZSS, Ogólne przepisy techniczne](https://www.pzss.org.pl/sedziowie/przepisy-issf-i-interpretacje), 1 January 2026, 6.3.4.1 to 6.3.4.8, pages 17 to 24. Its heading 6.3.4.3 has a slip, "Karabinu", which is not copied.
  - Italian: the UITS programmes of 2026 name no target, so the English names stay.
- The bulls of BDS Z 18 and BDMP Nr. 1, Nr. 3 and Nr. 6 were measured from the drawings, as the books give no numbers. Their `x` and `y` count from a bull near the middle. Do not move that origin: saved shots depend on it.
- A discipline shot at several distances has a stage for each, and the distance of a stage is that of its event. Those of BDS Mehrdistanz are from the BDS Sporthandbuch, 30 June 2026: handguns K 4.06 and K 4.07 (pages K-17 and K-18), shotguns with slugs L 11.07 and L 11.08 (pages L-61 and L-62), rifles L 12.07 and L 12.08 (pages L-69 and L-70). The Fertigkeit goes away from the target, the Parcours comes back, 5 shots at each distance.
- Those of BDMP are from its Sportordnung, 24 February 2026, part C: Police Pistol 1 to 4 C.6A.5 (page 25), C.6B.5 (pages 27 and 28), C.6D.5 (page 33) and C.6E.5 (page 35), NPA Service Pistol C.7.5 (page 36), Carry Pistol C.7C.5 (page 38), Pocket Pistol C.7D.5 (page 40), the 1500 matches C.8.2 (pages 42 and 43). The long guns of Police Pistol 2 and 1500, and Super Magnum, are shot on smaller faces at some distances, which are not in the catalogue: they have no stages by distance yet.
- `bdmp-epp` and `bdmp-epp-small` are one sheet: 40 shots go on the oval, the 10 of station 6 on the two small targets above it (BDMP Sportordnung, 24 February 2026, B.11.15, C.17 and D.25). The book gives their sizes; their places were measured from its drawing on page 57 of part B.
- `bds-z2-50m-zf` and `bds-z21-25m-buechse`: the places of the bulls were measured from the sheets on sale, with the printed ring sizes as the scale. Rule L 1.20 of the BDS Sporthandbuch allows two shots on each bull of Z 2.
- `bds-z6-50m-symbol` has no `rings`, so it gives no score: page Z-6 draws the rings 7 to 10 in its seven figures but states only the outer sizes. The places of the figures and the size of the light centres were measured on the sheet on sale, with the printed sizes as the scale. Add the rings when a book or a maker states them.
- `bdmp-nr1-100m` is also BDS Z 1, whose sheet is 395 x 395 mm (page Z-1). `bkv-speed` is also BDS Z 10.
- The BDS percussion book (30 August 2023, edited 12 October 2023, P 3.02) names its targets only "25 m-BDS-Präzisionsscheibe" and "100 m-BDS-Präzisionsscheibe". The first is Z 9: that sheet is sold as "Kurzwaffen BDS-Präzisionsscheibe", and the BDS target book of 17 November 2014 calls it "Kurzwaffen 25 m Präzision". The second is assumed to be Z 1: no page says it outright. Of the 100 m sheets, only Z 1 and the one for scopes are named BDS; Z 5, used with open sights for 3105 to 3107, 3109 and 3110, is the ISSF sheet. The [draft of the BDS handbook of March 2005](https://www.psv-schuetzen.de/docs/BDS-Sporthandbuch_2004_Entwurf.pdf) supports it: its percussion part names the same "100m-BDS-Präzisionsscheibe" (PDF pages 129 and 133), and its target part has two 100 m sheets named BDS, one with the rings of Z 1 (page 475) and one for scopes (page 477).
- A cartridge rule with an empty `any` is for loose powder and ball: it has a calibre, and no cartridge fits. The app objects to none there, as a cartridge gives the score the diameter of the ball.
- The BDS percussion book allows cartridges that were introduced with black powder (P 2.02.3) and lists none. `except` leaves out the common ones made for smokeless powder. One in doubt stays, such as .44 Special, which was sold with black powder too.
- `dsu-lper-3` is the sheet on sale with the DSU badge: four bulls for score and one marked "P" for sighters. The DSU handbook still prints an older sheet with six.
- `mdlsz-m5` has the rings of BDS Z 21 and one bull, as we know of no proof that its sheet has two.
- Sheets of several bulls whose distances the book prints: `ssaa-benchrest-score-100-yd` and `-200-yd` (SSAA Benchrest Rules No. 10, 2022, 25.4 and 25.5, pages 53 and 54, one shot on each by 12.10.4). Measured on the picture in the book, with its printed ring or box sizes as the scale: `ssaa-rimfire` (SSAA Field Rifle Rules No. 9, 2024, page 40), `ibs-rimfire-100yd` and `-50yd-green` (IBS Rimfire Rule Book 2025/2026, pages 34 and 32), the three `rfedeto-fclass-rimfire` faces (RFEDETO Carabina F-Class Rimfire, 17 April 2023, 5.1 to 5.3), `uits-hunter-300m` (UITS Ex Ordinanza 300 m, 2026, page 7) and the two `sfc-rif` faces (SFC Sporting and Hunting Rifle Rules, 13 July 2020, 4.1.2 and 4.2.1, with the print files of 2011). `knsa-dbrsa-kk-25m` is the WRABF 25 m sheet, to which the DBRSA rules refer (14 January 2014, chapter 3).
- On those sheets small sighters with fewer rings than the bulls for score are left out. Shots count from the first bull of the record: do not change its place.
- `oneOfSeveral`: the sheet has more targets, but we found no sure source for where they are. The face is one of them, and the app asks for a group for each.
- `marks` are printed shapes that score nothing. The white lines of the rapid fire faces have their size from the rules, and end at the edge of the black as in the pictures (ISSF 6.3.4.4, page 198; CSS 1.3.8 and figure 1; USAS 6.3.4.4, pages 202 and 203; DSB Sportordnung 2027, part 0, page 67). The white inside the square of `era-d-scheibe-11-fzf-300m` was measured on the drawing (ERA-Sportordnung 8.11), as was its place.
- The black of `knsa-militair-pistool` and `knsa-service-pistol-kk` ends about 1 cm before the edge of the sheet (KNSA part VI, pages 106 and 107); the sheet cuts ring 6 of the first. `ssv-ordonnanz-25m-pistole` has the same rings on a larger sheet: the black alone is 45 x 76 cm, with about 1 cm of white around it (SR 512.311, annex 2, no. 5, page 33).
- `dcra-tr-long-range`: a hit on the rest of the target counts 1, less a border of one inch (DCRA rules 2024, tables A and B, pages 9 and 10).
- Dimensions without a name of their own are in `sheet.values` under their C.I.P. symbol. 18 cartridges have only a name, and the two air gun pellets only a diameter.

The facts come from C.I.P. sheets, the documents in [SOURCES.md](SOURCES.md) and federation rule books. The project claims no rights in them and is not affiliated with or endorsed by the C.I.P., SAAMI, the makers or the federations.

License: AGPL-3.0-or-later, the data included
