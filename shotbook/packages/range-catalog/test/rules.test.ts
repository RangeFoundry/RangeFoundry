import { describe, expect, it } from 'vitest'
import {
  allows,
  type CartridgeRule,
  excludes,
  findById,
  isWideBore,
  loadCartridgeRules,
  loadCartridges,
  loadDisciplines,
  objectionTo,
} from '../src/index.ts'
import { covers, settles } from '../src/rules.ts'
import { withinStated } from '../src/stated-calibre.ts'

const [cartridges, rules, disciplines] = await Promise.all([loadCartridges(), loadCartridgeRules(), loadDisciplines()])

type Answer = 'allowed' | 'limits' | 'no'

/** Read in the rule books by hand: discipline, cartridge, answer, page. `limits`: the size fits, but the rules ask for more or were not read in a rule book. */
const pairs: [string, string, Answer, string?][] = [
  // air guns
  ['issf-10m-air-rifle', '4-5-mm-diabolo', 'allowed', '330'],
  ['issf-10m-air-rifle', '5-5-mm-diabolo', 'no', '330'],
  ['issf-10m-air-rifle', '4-mm-randz-court', 'no', '330'],
  ['issf-10m-air-pistol', '4-5-mm-diabolo', 'allowed', '358'],
  ['issf-10m-moving-target', '4-5-mm-diabolo', 'allowed', '462, 476'],
  ['issf-50m-rifle-prone', '4-5-mm-diabolo', 'no', '330, 358'],
  ['dsb-gewehr-10m', '4-5-mm-diabolo', 'limits', '32, 94, 130'],
  ['dsb-10m-pistole', '4-5-mm-diabolo', 'limits', '32, 98, 146, 148, 157'],
  ['bds-73xx-10m-luftpistole', '4-5-mm-diabolo', 'limits', 'J 2–3'],
  ['bds-75xx-10m-luftgewehr', '4-5-mm-diabolo', 'limits', 'J 2–3, J 6'],
  ['bkv-5001', '4-5-mm-diabolo', 'allowed', '167'],
  ['kyf-luftgewehr', '4-5-mm-diabolo', 'allowed', '17'],
  ['bhds-luftpistole', '4-5-mm-diabolo', 'allowed', '9, 19'],
  ['bsb-luftgewehr', '4-5-mm-diabolo', 'limits', '111'],
  ['dsu-dkp-1', '5-5-mm-diabolo', 'no', '147'],
  ['dsu-dlg-1', '5-5-mm-diabolo', 'limits', '149, 151–153, 155, 157, 159, 161'],
  ['uits-br50-unlimited-air', '5-5-mm-diabolo', 'allowed', '15'],
  ['uits-c10', '4-5-mm-diabolo', 'allowed', '330, 358, 462'],
  ['knsa-luchtgeweer-staand', '4-5-mm-diabolo', 'limits', '43'],
  ['nsra-air-rifle-60', '4-5-mm-diabolo', 'limits', '20'],
  ['nsra-air-pistol-60', '4-5-mm-diabolo', 'limits', '25–26'],
  ['nsf-10m-luftrifle-40-staende', '4-5-mm-diabolo', 'allowed', '12, 27'],
  ['cmp-air-rifle-60', '4-5-mm-diabolo', 'allowed', '15, 32'],
  ['nra-international-air-pistol', '4-5-mm-diabolo', 'allowed', '20–21'],
  ['sal-iup', '4-5-mm-diabolo', 'allowed', '19–20, 74, 80, 83'],
  ['dgi-luftriffel-15m', '4-5-mm-diabolo', 'allowed', '57–58'],
  ['svsf-luftgevar-staende', '4-5-mm-diabolo', 'allowed', '20'],
  ['rfedeto-pistola-aire-10m', '4-5-mm-diabolo', 'allowed', '10'],
  ['css-vzpu-10m-vleze', '4-5-mm-diabolo', 'allowed', '10'],
  // only the original calibre of the gun
  ['bdmp-dg-1', '6-5-creedmoor', 'limits', '274'],
  ['bdmp-dg-2', '243-win', 'limits', '277'],
  ['bdmp-dg-4-100m', '308-win', 'limits', '283'],
  ['bdmp-zg-1', '308-win', 'limits', '311'],
  ['bdmp-zg-2', '338-lapua-mag', 'no', '316'],
  ['bds-3106', '6-5-creedmoor', 'limits', 'L 12–14, L 21, L 32, L 78'],
  ['bds-1214', '9-mm-luger', 'limits', '29–31'],
  ['bds-1214', '40-s-w', 'no', '29–31'],
  ['bds-3109', '308-win', 'limits', '69–72'],
  ['bds-3109', '7-mm-rem-mag', 'no', '69–72'],
  ['bkv-3106', '243-win', 'no', '108–109'],
  ['bkv-1114', '9-mm-browning-court', 'limits', '90, 93'],
  ['dsb-ordonnanzgewehr-100m', '308-win', 'limits', '128, 130'],
  ['dsu-ldg-1', '8-x-57-is', 'limits', '69'],
  ['oesb-100m-ordonnanzgewehr-liegend', '6-5-creedmoor', 'limits', '2'],
  ['cmp-as-issued-rifle-a', '30-06-spring', 'limits', '53–54'],
  ['cmp-as-issued-rifle-a', '6-5-creedmoor', 'no', '53–54'],
  // the calibre is all they ask for
  ['bdmp-dg-3-100m', '223-rem', 'allowed', '279'],
  ['bdmp-zg-3', '338-lapua-mag', 'allowed', '318'],
  ['bdmp-zg-4', '338-lapua-mag', 'no', '326'],
  ['bdmp-f-class-tr-300m', '308-win', 'allowed', '324'],
  ['bdmp-f-class-tr-300m', '6-5-creedmoor', 'no', '324'],
  ['bdmp-epp-rifle', '223-rem', 'allowed', '476–477, 485'],
  ['bdmp-epp-rifle', '308-win', 'no', '476–477, 485'],
  ['bdmp-lr', '308-win', 'limits', '262'],
  ['bdmp-lr', '22-long-rifle', 'no', '262'],
  // no wadcutters
  ['bdmp-distinguished-revolver-1020', '38-special', 'limits', '151–152, 166–170, 240–243'],
  ['bdmp-distinguished-revolver-1020', '38-spl-wad-cut', 'no', '151–152, 166–170, 240–243'],
  ['bdmp-standard-revolver-4-25', '38-spl-wad-cut', 'no', '151–152, 166–170, 240–243'],
  // the lists of the BDS and the BKV
  ['bds-3226', '308-win', 'allowed', 'L 74, L 86, L 88'],
  ['bds-3226', '30-carbine', 'no', 'L 74, L 86, L 88'],
  ['bds-3226', '44-40-win', 'no', 'L 74, L 86, L 88'],
  ['bds-1201', '9-mm-luger', 'limits', 'K 16, K 35–36'],
  ['bds-1201', '9-mm-browning-court', 'no', 'K 16, K 35–36'],
  ['bds-1224', '9-mm-luger', 'limits', 'K 8, K 16'],
  ['bds-1224', '38-special', 'no', 'K 8, K 16'],
  ['bds-20xx-25m-buechse', '9-mm-luger', 'limits', 'L 37–38, L 88'],
  ['bds-20xx-25m-buechse', '22-long-rifle', 'limits', 'L 37–38, L 88'],
  ['bds-20xx-25m-buechse', '32-s-w-long', 'no', 'L 37–38, L 88'],
  ['bds-1202', '45-auto', 'limits', 'K 16, K 36'],
  ['bds-1202', '9-mm-luger', 'no', 'K 16, K 36'],
  ['bds-4821', '9-mm-luger', 'allowed', 'L 66–67, L 78, L 86, L 88'],
  ['bds-4821', '454-casull', 'no', 'L 66–67, L 78, L 86, L 88'],
  ['bds-4821', '357-sig', 'no', 'L 66–67, L 78, L 86, L 88'],
  ['bds-2101', '30-carbine', 'allowed', 'L 8–11, L 20, L 25, L 27, L 39–40, L 73, L 77, L 86, L 88'],
  ['bds-4801', '30-carbine', 'no', 'L 65–66, L 77, L 86, L 88'],
  ['bds-3105', '357-magnum', 'no', 'L 12, L 77, L 86, L 88'],
  ['bkv-1201', '9-mm-browning-court', 'no', '74–77, 91'],
  ['bkv-2101', '9-mm-luger', 'allowed', '100, 164–165'],
  ['bkv-2101', '357-magnum', 'no', '100, 164–165'],
  ['bkv-2103', '357-magnum', 'allowed', '101, 104, 164–165'],
  ['bkv-2103', '9-mm-luger', 'no', '101, 104, 164–165'],
  ['bds-4301', '12', 'limits', 'L 52, L 60–61'],
  ['bds-4301', '10', 'no', 'L 52, L 60–61'],
  // loose powder and ball: no cartridge
  ['bds-6143', '9-mm-luger', 'no', 'P 8'],
  ['bds-6493', '44-40-win', 'limits', 'P 8, P 13, P 23'],
  ['bds-6493', '45-70-govt', 'no', 'P 8, P 13, P 23'],
  // made for smokeless powder; the .44 Special was sold with black powder too
  ['bds-6493', '357-magnum', 'no', 'P 8, P 13, P 23'],
  ['bds-6493', '44-s-w-special', 'limits', 'P 8, P 13, P 23'],
  ['bds-6481', '308-win', 'no', 'P 8, P 13'],
  ['bds-6481', '9-mm-luger', 'no', 'P 8, P 13'],
  ['bds-6481', '45-70-govt', 'limits', 'P 8, P 13'],
  // sizes of SAAMI, a maker or a wildcat: only where the size is all that is asked, and never for the guns of old
  ['issf-300m-rifle-prone', '6-mm-gt', 'allowed', '325, 328–330'],
  ['issf-300m-rifle-prone', '338-edge', 'no', '325, 328–330'],
  ['issf-25m-centre-fire-pistol', '327-federal-mag', 'no', '358'],
  ['bdmp-dg-2', '277-sig-fury', 'no', '277'],
  ['bds-6181', '327-federal-mag', 'no', 'P 8, P 13'],
  ['bds-6481', '450-alaskan', 'no', 'P 8, P 13'],
  ['bds-6493', '460-rowland', 'no', 'P 8, P 13, P 23'],
  // the DSU leaves out short cartridges, those with a case below 40 mm
  ['dsu-lel-2', '300-ham-r', 'allowed', '66–68, 74'],
  ['dsu-lel-2', '30-rem-ar', 'no', '66–68, 74'],
  // the book asks for a case of the trade, or for one that SAAMI or C.I.P. lists
  ['bds-3101', '22-creedmoor', 'allowed', 'L 11–12, L 15, L 32–33, L 77, L 86'],
  ['nraa-300-m', '22-creedmoor', 'allowed', '77'],
  // only rifles made in series
  ['hss-100m-serijska-pap', '22-creedmoor', 'allowed', '17, 19, 40–41'],
  // nobody has read what the national rules say on cases
  ['nsf-200m-2x20', '6-mm-gt', 'limits', '12'],
  // 5,56 x 45 only where the book names it beside 223 Rem.
  ['icfra-australia-match-300m', '5-56-commercial', 'limits', '6–7'],
  ['nraa-ftr', '5-56-commercial', 'limits', '64, 68–70'],
  ['nraa-target-rifle', '5-56-commercial', 'no', '56–57, 73'],
  // other German books
  ['bsb-pistole-gk-1', '9-mm-luger', 'allowed', '41, 43, 146'],
  ['bsb-pistole-magnum-1', '6-35-browning', 'limits', '45, 47, 146'],
  ['kyf-gk-langwaffe-100m', '45-70-govt', 'limits', '23'],
  ['vdrbw-g-hzf-1', '308-win', 'allowed', '59, 76'],
  ['vdrbw-g-hzf-1', '222-rem', 'no', '59, 76'],
  ['dsb-25m-zentralfeuerpistole', '32-s-w-long-wad-cut', 'limits', '154, 157'],
  ['dsb-25m-zentralfeuerpistole', '357-magnum', 'no', '154, 157'],
  ['dsb-gewehr-50m', '22-long-rifle', 'allowed', '130–131'],
  // other countries
  ['issf-50m-rifle-prone', '22-long-rifle', 'allowed', '330, 358'],
  ['issf-50m-rifle-prone', '308-win', 'no', '330, 358'],
  ['issf-300m-rifle-prone', '6-5-creedmoor', 'allowed', '325, 328–330'],
  ['issf-300m-rifle-prone', '338-lapua-mag', 'no', '325, 328–330'],
  ['issf-25m-centre-fire-pistol', '357-magnum', 'no', '358'],
  ['nra-uk-kings-prize-final', '308-win', 'limits', '72–73'],
  ['nra-uk-kings-prize-final', '223-rem', 'no', '72–73'],
  ['nra-uk-tr-600-yd', '303-british', 'limits', '72'],
  ['fftir-830-25m', '9-mm-luger', 'limits', '9, 11'],
  ['fftir-830-25m', '40-s-w', 'no', '9, 11'],
  ['fftir-830-25m', '44-rem-mag', 'no', '9, 11'],
  ['fftir-810-200m', '308-win', 'limits', '17, 26–27, 70'],
  ['fftir-810-200m', '243-win', 'no', '17, 26–27, 70'],
  ['fftir-810-200m', '7-62-x-39', 'no', '17, 26–27, 70'],
  ['cmp-m1-carbine', '30-carbine', 'limits', '61'],
  ['nra-f-class-1000-yd', '6-5-creedmoor', 'limits', '11, 16'],
  ['svsf-gevar-65-liggande', '6-5-x-55-se', 'limits', '21–22'],
  ['svsf-kpist-liggande', '9-mm-luger', 'limits', '24'],
  ['ssv-300m-karabiner-2-stellungen', '7-5-x-55-suisse', 'limits', '4, 11'],
  ['uits-ex-ordinanza-300m-gruppo-10', '308-win', 'limits', '30, 36'],
  // the paragraph on ammunition or on the weapon asks for more
  ['bdmp-30-m1-carbine-25m', '30-carbine', 'limits', '286–305'],
  ['bdmp-30-m1-carbine-25m', '308-win', 'no', '286–305'],
  ['bdmp-zg-7-standard-300m', '308-win', 'limits', '514'],
  ['bdmp-zg-7-magnum-300m', '338-lapua-mag', 'limits', '516–517'],
  ['bdmp-zg-7-supermagnum-1000m', '408-chey-tac', 'limits', '519'],
  ['bdmp-dp-1', '9-mm-luger', 'limits', '111–118'],
  ['bdmp-dp-1', '38-spl-wad-cut', 'no', '111–118'],
  ['bdmp-dr-1', '38-special', 'limits', '178'],
  ['bdmp-dr-1', '32-s-w-long-wad-cut', 'no', '178'],
  ['bdmp-sar-1', '9-mm-luger', 'limits', '174, 176'],
  ['bdmp-sar-1', '38-spl-wad-cut', 'no', '174, 176'],
  ['bdmp-sar-2', '32-s-w-long-wad-cut', 'no', '174, 176'],
  ['bdmp-sp-1', '38-spl-wad-cut', 'allowed', '180–181, 184'],
  ['bkv-1205', '44-maximum', 'limits', '92'],
  ['bkv-1205', '45-colt', 'no', '92'],
  ['dsu-k-2', '44-rem-mag', 'limits', '37–38, 41, 44, 53'],
  ['dsu-k-2', '45-auto', 'limits', '37–38, 41, 44, 53'],
  ['dsu-k-14', '454-casull', 'no', '37–38, 41, 44, 53'],
  ['dsu-k-36', '460-s-w-mag', 'no', '37–38, 41, 44, 53'],
  ['dsu-k-36', '38-spl-wad-cut', 'no', '37–38, 41, 44, 53'],
  ['dsu-k-24', '38-spl-wad-cut', 'allowed', '37–38, 50–51'],
  ['dsu-kpel', '9-mm-luger', 'limits', '37–38, 58'],
  ['dsu-kpel', '38-spl-wad-cut', 'no', '37–38, 58'],
  ['dsu-ldg-2', '8-x-57-is', 'limits', '68, 70–71'],
  ['dsu-ldg-3', '8-x-57-is', 'limits', '68, 70–71'],
  ['dsu-ldg-3', '22-long-rifle', 'no', '68, 70–71'],
  ['dsu-lem-2', '308-win', 'limits', '66–68, 76–77'],
  ['dsu-lem-2', '22-long-rifle', 'no', '66–68, 76–77'],
  ['dsu-lem-2', '300-win-mag', 'no', '66–68, 76–77'],
  ['dsu-lper-1', '7-mm-rem-mag', 'no', '66–68, 89–90'],
  ['dsu-lper-1', '308-win', 'limits', '66–68, 89–90'],
  ['dsu-lhg-2', '300-win-mag', 'no', '66–68, 100, 102'],
  ['dsu-lhg-2', '308-win', 'limits', '66–68, 100, 102'],
  ['dsu-lrg-2', '300-win-mag', 'allowed', '66–68, 84'],
  ['vdrbw-g-30-m1-25', '30-carbine', 'limits', '59, 72'],
  ['vdrbw-g-rm-1', '308-win', 'limits', '60'],
  ['vdrbw-g-rm-2', '308-win', 'limits', '62'],
  ['vdrbw-g-h-2', '308-win', 'allowed', '59, 68'],
  ['vdrbw-p-g-1', '9-mm-luger', 'allowed', '32, 40'],
  ['vdrbw-p-g-1', '454-casull', 'no', '32, 40'],
  ['vdrbw-p-d-1', '9-mm-luger', 'limits', '34'],
  ['vdrbw-p-d-1', '454-casull', 'no', '34'],
  ['vdrbw-r-g-1', '45-colt', 'allowed', '32, 42'],
  ['vdrbw-r-g-1', '454-casull', 'no', '32, 42'],
  ['vdrbw-r-d-1', '357-magnum', 'limits', '36'],
  ['vdrbw-r-d-1', '460-s-w-mag', 'no', '36'],
  ['kyf-gk-k1', '9-mm-luger', 'limits', '40–41'],
  ['kyf-gk-k2', '9-mm-luger', 'allowed', '41'],
  ['kyf-gk-k2', '454-casull', 'no', '41'],
  ['kyf-sportpistole-gk', '45-auto', 'allowed', '20'],
  ['kyf-sportpistole-gk', '454-casull', 'no', '20'],
  ['kyf-duell', '22-long-rifle', 'allowed', '20, 33'],
  ['kyf-duell', '454-casull', 'no', '20, 33'],
  ['kyf-gk-buechse-kurzwaffenkaliber-25m', '9-mm-luger', 'allowed', '24'],
  ['kyf-gk-buechse-kurzwaffenkaliber-25m', '454-casull', 'no', '24'],
  ['kyf-gk-l1-50m', '22-long-rifle', 'limits', '35'],
  ['kyf-gk-l1-100m', '308-win', 'limits', '35'],
  ['bsb-langwaffe-spezial-3-50m', '30-carbine', 'limits', '78'],
  ['bsb-duellpistole', '22-long-rifle', 'allowed', '50'],
  ['bsb-duellpistole', '9-mm-luger', 'no', '50'],
  ['bsb-pp1', '9-mm-luger', 'allowed', '51, 53–57, 61, 146'],
  ['sal-25m-isopistooli', '32-s-w-long', 'limits', '18–20'],
  ['ssv-25m-zentralfeuerpistole', '32-s-w-long', 'limits', 'TRP 5, TRSP 6, TRSP 8'],
  ['rfedeto-pistola-fuego-central-25m', '32-s-w-long', 'limits', '10'],
  ['rfedeto-pistola-9mm', '9-mm-luger', 'limits', '7–8'],
  ['nra-international-sport-centre-fire', '38-spl-wad-cut', 'limits', '16, 18–19'],
  ['nra-international-sport-centre-fire', '357-magnum', 'no', '16, 18–19'],
  ['ssv-300m-stgw57-liegend', '7-5-x-55-suisse', 'limits', '4, 11'],
  ['ssv-300m-stgw90-liegend', '223-rem', 'limits', '4, 11'],
  ['ssv-300m-gewehr-liegend', '308-win', 'allowed', '3, 11'],
  ['fftir-811-200m', '308-win', 'limits', '17, 28–29, 65, 70'],
  ['fftir-812-200m', '223-rem', 'limits', '17, 29–30, 65, 70'],
  ['fftir-813-200m', '223-rem', 'limits', '17, 32, 70'],
  ['fftir-832-25m', '45-auto', 'limits', '9, 12, 15'],
  ['cmp-m16-eic', '223-rem', 'limits', '64'],
  ['cmp-f-class-1000-yard', '6-5-creedmoor', 'limits', '57'],
  ['cmp-f-class-1000-yard', '22-long-rifle', 'no', '57'],
  ['nraa-sporter', '308-win', 'limits', '19, 79–81'],
  ['nraa-f-open', '308-win', 'limits', '19, 60–61'],
  ['dskyu-grovpistol-50m', '45-auto', 'limits', 'Tillæg H 2'],
  ['dskyu-super-grov-25m', '45-colt', 'limits', 'Tillæg I 2'],
  ['dskyu-historisk-aabent-300m', '6-5-x-55-se', 'limits', 'Tillæg N 2–5'],
  ['nsf-nais-8f', '32-s-w-long', 'limits', '6, Pistol 10'],
  ['nsf-nais-8g', '9-mm-luger', 'limits', '6, Pistol 10'],
  ['svsf-ak4-bana', '308-win', 'limits', '10'],
  ['svsf-langhall-tavla-bc', '338-lapua-mag', 'allowed', '9'],
  // pistol cartridges only where the table names them
  ['bds-3101', '308-win', 'allowed', 'L 11–12, L 15, L 32–33, L 77, L 86'],
  ['bds-3101', '30-carbine', 'no', 'L 11–12, L 15, L 32–33, L 77, L 86'],
  ['bds-3104', '30-carbine', 'no', 'L 12, L 77, L 86'],
  ['bds-3105', '45-70-govt', 'allowed', 'L 12, L 77, L 86, L 88'],
  ['bds-3105', '44-40-win', 'no', 'L 12, L 77, L 86, L 88'],
  ['bds-3112', '223-rem', 'allowed', 'L 14–15, L 21–22, L 28–29, L 67–68, L 78, L 86, L 88'],
  ['bds-3112', '30-carbine', 'no', 'L 14–15, L 21–22, L 28–29, L 67–68, L 78, L 86, L 88'],
  ['bds-3117', '308-win', 'allowed', 'L 13, L 15, L 33, L 78, L 86'],
  ['bds-3117', '30-carbine', 'no', 'L 13, L 15, L 33, L 78, L 86'],
  // 4 mm rimfire only, but for the BSB
  ['bhds-zimmerstutzen-aufgelegt', '4-mm-randz-long', 'allowed', '15'],
  ['bhds-zimmerstutzen-aufgelegt', '4-mm-m20', 'no', '15'],
  ['dsb-gewehr-15m', '4-mm-randz-long', 'allowed', '94, 130'],
  ['dsb-gewehr-15m', '4-mm-m20', 'no', '94, 130'],
  ['bsb-zimmerstutzen-10m', '4-mm-m20', 'allowed', '107–108'],
  // the Belgian and the Dutch book
  ['rbssf-25m-gros-calibre', '9-mm-luger', 'limits', '2'],
  ['rbssf-25m-gros-calibre', '357-magnum', 'no', '2'],
  ['ssv-as-p25', '22-long-rifle', 'allowed', '2'],
  ['ssv-as-p25', '9-mm-luger', 'no', '2'],
  ['rbssf-leveraction-50m', '44-rem-mag', 'allowed', '95, 103'],
  ['rbssf-leveraction-50m', '50-ae', 'no', '95, 103'],
  ['rbssf-sportkarabijn-50m', '9-mm-luger', 'allowed', '95–97, 103'],
  ['rbssf-sportkarabijn-50m', '30-carbine', 'no', '95–97, 103'],
  ['knsa-kkg-vrij-liggend-50m', '22-long-rifle', 'limits', '52, 63, 69'],
  ['knsa-gkg-vrij-liggend-300m', '308-win', 'allowed', '74, 78'],
  ['knsa-gkg-vrij-liggend-300m', '338-lapua-mag', 'no', '74, 78'],
  ['knsa-veteranengeweer-100m', '8-x-57-is', 'limits', '76, 78'],
  ['knsa-veteranengeweer-100m', '223-rem', 'no', '76, 78'],
  ['knsa-vrij-pistool', '22-long-rifle', 'allowed', '109, 113–114'],
  ['knsa-sportpistool-zwaar', '38-spl-wad-cut', 'limits', '109–110, 113'],
  ['knsa-sportpistool-zwaar', '357-magnum', 'no', '109–110, 113'],
  ['knsa-militair-pistool-24', '44-rem-mag', 'limits', '109–110, 112'],
  ['knsa-service-pistol-gk-24', '45-auto', 'limits', '109–110, 112'],
  ['knsa-service-pistol-gk-24', '44-rem-mag', 'no', '109–110, 112'],
  ['uits-ex-ordinanza-300m-gruppo-11', '308-win', 'limits', '30, 36'],
  ['knsa-militair-geweer-100m', '308-win', 'limits', '74–75, 78'],
  // the last calibre a range names: nothing named above it
  ['bdmp-cism-100m', '318-riml-n-e', 'no', '270–271'],
  ['bdmp-sg-1', '8-15-x-46-r', 'no', '255–256, 258–259'],
  ['bdmp-fg-1', '8-2-x-53-r', 'no', '440–441'],
  ['bdmp-zg-4', '325-wsm', 'no', '326'],
  ['issf-300m-standard-rifle', '32-40-win', 'no', '325, 328–330'],
  ['hss-100m-serijska-pap', '325-wsm', 'allowed', '17, 19, 40–41'],
  // a book that states 8 mm as .323 takes the .32 cartridges, one that says plain 8 mm does not; .325 WSM only where Magnums are in
  ['bds-3101', '32-win-spec', 'allowed', 'L 11–12, L 15, L 32–33, L 77, L 86'],
  ['bds-3101', '325-wsm', 'no', 'L 11–12, L 15, L 32–33, L 77, L 86'],
  ['bds-3117', '32-win-spec', 'allowed', 'L 13, L 15, L 33, L 78, L 86'],
  ['bds-3117', '325-wsm', 'no', 'L 13, L 15, L 33, L 78, L 86'],
  ['bkv-3101', '32-win-spec', 'allowed', '106, 111, 164'],
  ['bkv-3101', '325-wsm', 'no', '106, 111, 164'],
  ['bkv-3117', '32-win-spec', 'allowed', '111, 113, 164'],
  ['bkv-3117', '325-wsm', 'no', '111, 113, 164'],
  ['knsa-gkg-vrij-liggend-300m', '32-win-spec', 'allowed', '74, 78'],
  ['knsa-gkg-vrij-liggend-300m', '325-wsm', 'no', '74, 78'],
  ['dsb-rsb-gk-100m-zf-auflage', '32-win-spec', 'allowed', '177'],
  ['dsb-rsb-gk-100m-zf-auflage', '325-wsm', 'no', '177'],
  ['dsu-lez-2', '32-win-spec', 'allowed', '66–68, 79, 86, 88'],
  ['dsu-lez-2', '325-wsm', 'allowed', '66–68, 79, 86, 88'],
  ['bds-3101', '32-20-win', 'no', 'L 11–12, L 15, L 32–33, L 77, L 86'],
  ['bkv-3101', '32-20-win', 'allowed', '106, 111, 164'],
  ['dsu-lem-2', '32-win-spec', 'limits', '66–68, 76–77'],
  ['dsu-lem-2', '325-wsm', 'no', '66–68, 76–77'],
  ['bdmp-sg-1', '32-win-spec', 'no', '255–256, 258–259'],
  ['dsb-gewehr-300m', '32-win-spec', 'no', '32, 95–97, 130'],
  ['ssv-300m-gewehr-liegend', '32-win-spec', 'no', '3, 11'],
  // no Magnum, nothing below 5.56 mm: only the overview table of the book says so
  ['era-d-standardgewehr-300m', '308-win', 'limits', '32–33, 36, 58'],
  ['era-d-standardgewehr-300m', '300-win-mag', 'no', '32–33, 36, 58'],
  ['era-d-freies-zf-gewehr-300m', '7-mm-rem-mag', 'no', '32–33, 36, 58'],
  ['era-d-freies-zf-gewehr-300m', '17-rem', 'no', '32–33, 36, 58'],
  ['era-d-freies-gewehr-300m-30', '17-rem', 'no', '34, 58'],
  // nothing named below the first calibre
  ['fltas-pistolet-sport-cal-fac-25m', '5-45x18', 'no', '7'],
  ['fltas-pistolet-sport-cal-fac-25m', '9-mm-luger', 'allowed', '7'],
  ['rbssf-300m-3-positions', '5-45-x-39', 'no', '1'],
  ['bdmp-zg-3', '340-weath-mag', 'no', '318'],
  ['bds-3101', '8-15-x-46-r', 'no', 'L 11–12, L 15, L 32–33, L 77, L 86'],
  ['bds-3104', '375-h-h-mag', 'no', 'L 12, L 77, L 86'],
  ['bds-3104', '9-5-x-57-mannl-sch', 'no', 'L 12, L 77, L 86'],
  ['bds-3104', '9-3-x-72-r', 'allowed', 'L 12, L 77, L 86'],
  ['bds-3104', '9-3-x-62', 'allowed', 'L 12, L 77, L 86'],
  ['bds-3105', '458-win-mag', 'allowed', 'L 12, L 77, L 86, L 88'],
  ['bds-3105', '460-weath-mag', 'no', 'L 12, L 77, L 86, L 88'],
  ['bds-3117', '318-riml-n-e', 'no', 'L 13, L 15, L 33, L 78, L 86'],
  ['bds-4105', '460-weath-mag', 'no', 'L 32, L 77, L 86'],
  ['bds-4105', '458-win-mag', 'allowed', 'L 32, L 77, L 86'],
  ['bkv-3101', '8-15-x-46-r', 'no', '106, 111, 164'],
  ['bkv-3104', '375-h-h-mag', 'no', '107, 164'],
  ['bkv-3104', '9-3-x-72-r', 'allowed', '107, 164'],
  ['bkv-3105', '460-s-w-mag', 'no', '107, 164'],
  ['bkv-3105', '45-70-govt', 'allowed', '107, 164'],
  ['bkv-3117', '318-riml-n-e', 'no', '111, 113, 164'],
  ['bkv-3113', '375-ruger', 'no', '109–111, 164'],
  ['bkv-3113', '9-3-x-62', 'allowed', '109–111, 164'],
  ['bkv-4105', '460-steyr', 'no', '110, 164'],
  ['bkv-4105', '375-h-h-mag', 'allowed', '110, 164'],
  ['vdrbw-g-rzf-1', '340-weath-mag', 'no', '59, 74'],
  ['kyf-gk-l3-50m', '8-15-x-46-r', 'no', '37'],
  ['dsb-gewehr-50m-gk', '8-15-x-46-r', 'allowed', '32, 94, 96–98, 130'],
  ['dsb-gewehr-50m-gk', '318-riml-n-e', 'no', '32, 94, 96–98, 130'],
  ['dsb-gewehr-100m-gk', '8-15-x-46-r', 'no', '32, 96, 130'],
  ['dsb-gewehr-300m', '8-15-x-46-r', 'no', '32, 95–97, 130'],
  ['issf-300m-rifle-prone', '8-15-x-46-r', 'no', '325, 328–330'],
  ['issf-300m-rifle-prone', '8-x-57-is', 'allowed', '325, 328–330'],
  ['sal-300m-kivaari-makuu', '8-15-x-46-r', 'no', '19, 27–28'],
  ['ssv-300m-gewehr-liegend', '8-15-x-46-r', 'no', '3, 11'],
  ['ssv-300m-standardgewehr-2-stellungen', '8-15-x-46-r', 'no', '3, 11'],
  ['knsa-gkg-vrij-liggend-300m', '8-15-x-46-r', 'no', '74, 78'],
  ['rfedeto-rifle-300m-tendido', '8-15-x-46-r', 'no', '11'],
  ['rfedeto-fclass-open-1000yd', '8-15-x-46-r', 'no', '4–5'],
  ['svsf-langhall-tavla-bc', '44-40-win', 'no', '9'],
  ['svsf-langhall-tavla-bc', '10-75-x-68', 'allowed', '9'],
  ['rbssf-leveraction-50m', '45-70-govt', 'allowed', '95, 103'],
  ['rbssf-leveraction-50m', '458-win-mag', 'no', '95, 103'],
  ['rbssf-sportkarabijn-50m', '454-casull', 'no', '95–97, 103'],
  // the first calibre a range names
  ['bdmp-dg-3-100m', '222-rem', 'allowed', '279'],
  ['bdmp-dg-3-100m', '5-45-x-39', 'no', '279'],
  ['oesb-sslg-1-10', '223-rem', 'allowed', '1'],
  ['oesb-sslg-1-10', '5-45-x-39', 'no', '1'],
  ['bds-3103', '204-ruger', 'allowed', 'L 12, L 77, L 86'],
  ['bds-3103', '5-mm-35-smc', 'no', 'L 12, L 77, L 86'],
  ['bkv-3103', '5-mm-35-smc', 'no', '107, 164'],
  ['bkv-3103', '243-win', 'allowed', '107, 164'],
  ['vdrbw-g-h-2', '25-06-rem', 'no', '59, 68'],
  ['vdrbw-g-h-2', '6-5-x-52-r', 'allowed', '59, 68'],
  ['vdrbw-g-r-1', '5-45-x-39', 'no', '59, 64'],
  ['vdrbw-g-r-1', '223-rem', 'allowed', '59, 64'],
  ['vdrbw-g-h-1', '222-rem', 'no', '59, 66'],
  ['vdrbw-g-rzf-1', '222-rem', 'no', '59, 74'],
  ['vdrbw-g-h-6-100', '222-rem', 'no', '59, 89'],
  ['vdrbw-g-h-6-100', '223-rem', 'allowed', '59, 89'],
  ['kyf-gk-l3-50m', '5-45-x-39', 'no', '37'],
  ['kyf-gk-l5-100m', '5-45-x-39', 'no', '38'],
  ['bdmp-sp-1', '7-65-parabellum', 'no', '180–181, 184'],
  ['bdmp-sp-1', '32-s-w-long-wad-cut', 'allowed', '180–181, 184'],
  ['bdmp-sp-1', '460-s-w-mag', 'no', '180–181, 184'],
  ['vdrbw-p-g-1', '7-65-parabellum', 'allowed', '32, 40'],
  ['vdrbw-p-g-1', '7-62-x-25-tokarev', 'no', '32, 40'],
  ['vdrbw-p-d-1', '7-62-x-25-tokarev', 'no', '34'],
  ['vdrbw-r-g-1', '7-62-nagant', 'no', '32, 42'],
  ['vdrbw-r-d-1', '7-62-nagant', 'no', '36'],
  ['kyf-sportpistole-gk', '7-63-mauser', 'no', '20'],
  ['kyf-duell', '7-62-nagant', 'no', '20, 33'],
  ['dsb-25m-grosskaliber-32', '7-63-mauser', 'no', '32, 99–100'],
  ['dsb-25m-grosskaliber-32', '32-s-w-long-wad-cut', 'allowed', '32, 99–100'],
  ['bhds-sportpistole-zentralfeuer', '7-5-ord-suisse', 'no', '9, 21'],
  ['bhds-sportpistole-zentralfeuer', '38-special', 'allowed', '9, 21'],
  ['dgi-grov-25m', '7-5-ord-suisse', 'no', '85–86'],
  ['dgi-grov-25m', '38-special', 'allowed', '85–86'],
  ['vdrbw-p-r-1', '454-casull', 'no', '32, 53'],
  ['vdrbw-p-r-1', '460-s-w-mag', 'no', '32, 53'],
  ['vdrbw-p-r-1', '45-win-mag', 'no', '32, 53'],
  ['vdrbw-p-r-1', '45-colt', 'allowed', '32, 53'],
  ['kyf-gk-buechse-kurzwaffenkaliber-25m', '455-mk-ii', 'no', '24'],
  ['kyf-gk-k2', '455-mk-ii', 'no', '41'],
  // groups and lists of names
  ['bkv-3113', '30-carbine', 'no', '109–111, 164'],
  ['bkv-3101', '30-carbine', 'allowed', '106, 111, 164'],
  ['dsu-lla', '44-rem-mag', 'limits', '66–68, 81'],
  ['dsu-lla', '30-30-win', 'limits', '66–68, 81'],
  ['dsu-lla', '25-35-win', 'limits', '66–68, 81'],
  ['dsu-lla', '223-rem', 'no', '66–68, 81'],
  ['dsu-lla', '243-win', 'no', '66–68, 81'],
  ['dsu-lla', '6-5-creedmoor', 'no', '66–68, 81'],
  ['dsu-lla', '454-casull', 'no', '66–68, 81'],
  ['dsu-lph-1', '308-win', 'limits', '66–68, 103'],
  ['dsu-lph-2', '308-win', 'allowed', '66–68, 104'],
  ['dsu-lph-2', '6-5-creedmoor', 'no', '66–68, 104'],
  ['dsu-lel-1', '44-rem-mag', 'allowed', '66–68, 73'],
  ['dsu-lel-1', '45-win-mag', 'allowed', '66–68, 73'],
  ['dsu-lel-1', '9-mm-luger', 'no', '66–68, 73'],
  ['dsu-lel-1', '454-casull', 'no', '66–68, 73'],
  ['dsu-lel-2', '30-06-spring', 'allowed', '66–68, 74'],
  ['dsu-lel-2', '7-62-x-39', 'no', '66–68, 74'],
  ['dsu-lez-2', '300-win-mag', 'allowed', '66–68, 79, 86, 88'],
  ['dsu-lez-2', '375-h-h-mag', 'allowed', '66–68, 79, 86, 88'],
  ['dsu-lez-2', '9-3-x-74-r', 'no', '66–68, 79, 86, 88'],
  ['dsu-lez-2', '30-carbine', 'no', '66–68, 79, 86, 88'],
  ['dsu-lrg-2', '44-40-win', 'no', '66–68, 84'],
  ['dsu-lrmov-2', '7-62-x-39', 'allowed', '66–68, 93, 97, 107, 111'],
  ['dsu-lhg-2', '7-62-x-39', 'no', '66–68, 100, 102'],
  ['dsu-lhg-1', '17-hmr', 'no', '66–68, 99, 101'],
  ['dsu-lhg-1', '22-win-mag-r-f', 'allowed', '66–68, 99, 101'],
  ['dsu-lhg-1', '45-win-mag', 'no', '66–68, 99, 101'],
  ['dsu-lhg-1', '45-auto', 'allowed', '66–68, 99, 101'],
  ['dsu-lhmov-1', '17-hmr', 'no', '66–68, 105, 109'],
  ['dsu-lhmov-1', '454-casull', 'no', '66–68, 105, 109'],
  ['dsu-lhmov-1', '30-carbine', 'allowed', '66–68, 105, 109'],
  ['rfedeto-fclass-rimfire-open-50m', '17-hmr', 'allowed', '7, 18'],
  ['rfedeto-fclass-rimfire-open-50m', '22-short', 'no', '7, 18'],
  ['nsf-hurtigpistol-7g', '7-5-ord-suisse', 'no', '6, 8'],
  ['nsf-hurtigpistol-7g', '357-magnum', 'limits', '6, 8'],
  ['nsf-hurtigpistol-7g', '38-special', 'limits', '6, 8'],
  ['fpt-ppc', '7-5-ord-suisse', 'no', 'FPT 9, SKOE No 03 p. 1, TAF 1–2'],
  ['fpt-ppc', '9-mm-luger', 'limits', 'FPT 9, SKOE No 03 p. 1, TAF 1–2'],
  ['ssz-vpi-plastove-standard', '7-5-ord-suisse', 'no', '11'],
  ['ssz-vpi-plastove-standard', '357-magnum', 'no', '11'],
  ['ssz-vpi-plastove-standard', '9-mm-luger', 'allowed', '11'],
  ['ssz-vpi-plastove-open', '7-5-ord-suisse', 'no', '12–13'],
  ['ssz-vpi-plastove-open', '44-rem-mag', 'limits', '12–13'],
  ['hss-25m-pistolj-revolver-sp-serijski-15-15', '7-5-ord-suisse', 'no', '15, 18'],
  ['hss-25m-pistolj-revolver-sp-serijski-15-15', '9-mm-luger', 'allowed', '15, 18'],
  ['bdmp-dg-3-100m', '219-zipper', 'no', '279'],
  ['vdrbw-g-r-1', '218-bee', 'no', '59, 64'],
  ['vdrbw-g-h-3', '222-rem', 'no', '59, 70'],
  ['vdrbw-g-h-3', '223-rem', 'allowed', '59, 70'],
  ['vdrbw-g-h-1', '219-zipper', 'no', '59, 66'],
  ['oesb-sslg-1-10', '222-rem', 'no', '1'],
  ['oesb-sslg-1-10', '219-zipper', 'no', '1'],
  ['bds-3104', '25-06-rem', 'allowed', 'L 12, L 77, L 86'],
  ['bkv-3113', '25-06-rem', 'allowed', '109–111, 164'],
  ['dsu-lel-1', '357-magnum', 'allowed', '66–68, 73'],
  ['rbssf-pistool-superkaliber-25m', '9-mm-luger', 'limits', '3'],
  // the Belgian list and the French TAR book
  ['rbssf-300m-couche', '308-win', 'allowed', '1'],
  ['rbssf-300m-couche', '8-15-x-46-r', 'no', '1'],
  ['fftir-831-vitesse-reglementaire', '9-mm-luger', 'limits', '9, 12–13'],
  ['fftir-831-vitesse-reglementaire', '357-magnum', 'no', '9, 12–13'],
]

/** What a rule asks for beside the calibre, read the same way: at least one discipline of each condition. */
const asked: [string, string][] = [
  ['bdmp-zg-2', 'original'],
  ['bds-3106', 'converted'],
  ['bkv-1114', 'original gun'],
  ['bdmp-pp-1', 'class'],
  ['kyf-gk-langwaffe-100m', 'action'],
  ['bdmp-sm', 'power'],
  ['bdmp-lr', 'bullet'],
  ['bdmp-30-m1-carbine-25m', 'gun'],
  ['bdmp-zg-7-standard-300m', 'power'],
  ['bdmp-zg-7-magnum-300m', 'action power'],
  ['bdmp-zg-7-supermagnum-1000m', 'power'],
  ['bdmp-dp-1', 'gun bullet'],
  ['bdmp-dr-1', 'gun bullet'],
  ['bdmp-sar-1', 'bullet'],
  ['bds-1224', 'gun power'],
  ['bds-20xx-25m-buechse', 'class'],
  ['rbssf-25m-gros-calibre', 'bullet'],
  ['nsra-air-pistol-60', 'bullet'],
  ['vdrbw-g-rm-2', 'converted gun'],
  ['vdrbw-g-30-m1-25', 'gun'],
  ['vdrbw-p-d-1', 'gun'],
  ['vdrbw-r-d-1', 'gun'],
  ['dsu-k-2', 'bullet'],
  ['dsu-kpel', 'bullet'],
  ['dsu-ldg-3', 'gun'],
  ['dsu-lem-2', 'power'],
  ['dsu-lhg-2', 'power'],
  ['dsu-lper-1', 'power'],
  ['kyf-gk-k1', 'gun'],
  ['kyf-gk-l1-50m', 'original gun'],
  ['bsb-langwaffe-spezial-3-50m', 'gun'],
  ['dsb-25m-zentralfeuerpistole', 'bullet'],
  ['issf-25m-centre-fire-pistol', 'bullet'],
  ['sal-25m-isopistooli', 'bullet'],
  ['ssv-25m-zentralfeuerpistole', 'bullet'],
  ['ssv-300m-stgw57-liegend', 'gun bullet'],
  ['ssv-300m-stgw90-liegend', 'gun bullet'],
  ['ssv-300m-karabiner-2-stellungen', 'gun bullet'],
  ['knsa-kkg-vrij-liggend-50m', 'bullet power'],
  ['knsa-militair-geweer-100m', 'gun'],
  ['knsa-veteranengeweer-100m', 'original gun'],
  ['knsa-sportpistool-zwaar', 'bullet'],
  ['knsa-militair-pistool-24', 'bullet'],
  ['knsa-service-pistol-gk-24', 'bullet power'],
  ['fftir-810-200m', 'gun bullet'],
  ['fftir-811-200m', 'gun action bullet'],
  ['fftir-812-200m', 'gun action bullet'],
  ['fftir-813-200m', 'action bullet'],
  ['fftir-830-25m', 'gun bullet'],
  ['fftir-832-25m', 'original gun bullet'],
  ['nra-international-sport-centre-fire', 'bullet'],
  ['nra-uk-kings-prize-final', 'bullet'],
  ['cmp-m1-carbine', 'original gun'],
  ['cmp-m16-eic', 'gun'],
  ['nraa-sporter', 'gun'],
  ['dskyu-grovpistol-50m', 'gun bullet power'],
  ['dskyu-super-grov-25m', 'bullet'],
  ['dskyu-historisk-aabent-300m', 'original gun'],
  ['nsf-nais-8f', 'bullet'],
  ['nsf-nais-8g', 'bullet power'],
  ['svsf-gevar-65-liggande', 'gun'],
  ['svsf-kpist-liggande', 'gun bullet'],
  ['svsf-ak4-bana', 'gun bullet'],
  ['rfedeto-pistola-fuego-central-25m', 'bullet'],
  ['rfedeto-pistola-9mm', 'bullet power'],
  ['uits-ex-ordinanza-300m-gruppo-10', 'bullet'],
  ['uits-ex-ordinanza-300m-gruppo-11', 'gun bullet'],
  ['nraa-f-open', 'bullet'],
  ['dsu-lla', 'class'],
  ['dsu-lph-1', 'action'],
  ['dsb-gewehr-10m', 'power'],
  ['dsu-dlg-1', 'power'],
  ['bsb-luftpistole', 'power bullet'],
  ['knsa-luchtgeweer-staand', 'bullet'],
]

/** The last calibre of a range as the books write it, in mm and in inches. */
const lasts: Record<string, [number, number]> = {
  '6.4': [6.4, 0.244],
  '7': [7, 0.284],
  '8': [8, 0.315],
  '.323': [8, 0.323],
  '8.2': [8.2, 0.323],
  '8.38': [8.38, 0.33],
  // the book states the bullet, which 325 WSM has
  '.323 DIA': [8.2, 0.325],
  '.338': [8.6, 0.338],
  '9.3': [9.3, 0.366],
  '.38': [9.65, 0.38],
  // the book says under .40
  '.40': [10.15, 0.399],
  '10.8': [10.8, 0.425],
  '.45': [11.43, 0.45],
  '.455': [11.56, 0.455],
  '11.63': [11.63, 0.458],
  '.460': [11.68, 0.46],
  '.50': [12.7, 0.5],
}

/** Where the text of the rule does not end with it. */
const lastOf: Record<string, string> = {
  'bds-4105': '11.63',
  'bkv-4105': '11.63',
  'vdrbw-g-h-6-100': '8',
  'hss-100m-serijska-pap': '.323 DIA',
  'dsu-k-24': '.50',
  // .325 WSM is one of the Magnums of its third group
  'dsu-lez-2': '.323 DIA',
  'dsu-lhg-1': '.45',
  'dsu-lhmov-1': '.45',
  'dsu-lhmov-1 rifle': '8',
  'kyf-gk-k2': '.45',
  'dsb-25m-grosskaliber-32': '.323',
  'dgi-grov-15m': '.38',
  'kyf-gk-k2-a': '.45',
}

/** The number in the name is above the calibre of the bullet, is none (666T, 6.5 mm), or is in hundredths of an inch before an x. */
const sameBullet = ['7-21-firebird', '666t', '22-x-47-lapua', '25-x-47-lapua']

/** The calibre in the name: `6,5 x 55`, `7 mm Rem. Mag.`, `45-70`, `500/416`: the latter of two. */
function calibreOf(name: string): { mm?: number; inch?: number } {
  const [, first = '', second, unit] = /^([\d,]+)(?:\/(\d{3}))?( ?mm| x )?/i.exec(name) ?? []
  const digits = second ?? first
  if (unit || digits.includes(',') || digits.length === 1) return { mm: Number(digits.replace(',', '.')) }
  return { inch: Number(`0.${digits}`) }
}

const answer = (rule: CartridgeRule | undefined, id: string): Answer | undefined => {
  const c = findById(cartridges, id)
  if (!rule || !c) return undefined
  if (allows(rule, c)) return 'allowed'
  return covers(rule, c) ? 'limits' : 'no'
}

// no factory case, none a rifle made in series is for, none that SAAMI or C.I.P. lists, none C.I.P. gives a length for, a length that no Magnum needs
it.each([
  ['bds-3101', '6-5-tcu'],
  ['hss-100m-serijska-pap', '6-5-tcu'],
  ['nraa-300-m', '6-5-tcu'],
  ['bdmp-sports-carbine-zg', '327-federal-mag'],
  ['bds-3112', '22-creedmoor'],
  ['bds-3113', '22-creedmoor'],
  ['bds-4105', '33-sherman-mag'],
])('%s with %s: nothing for it and nothing against it', (discipline, id) => {
  const rule = rules.find((r) => r.disciplines.includes(discipline))
  const cartridge = findById(cartridges, id)
  expect(rule && cartridge && [covers(rule, cartridge), excludes(rule, cartridge)]).toEqual([false, false])
})

describe('what the rule books say', () => {
  it.each(pairs)('%s with %s: %s, page %s', (discipline, cartridge, expected, page) => {
    const rule = rules.find((r) => r.disciplines.includes(discipline))
    expect(answer(rule, cartridge)).toBe(expected)
    expect(rule?.read?.page).toBe(page)
  })

  it.each(asked)('%s asks for more: %s', (discipline, conditions) => {
    expect(rules.find((r) => r.disciplines.includes(discipline))?.conditions?.join(' ')).toBe(conditions)
  })

  it('have a sample of each condition', () => {
    const sampled = asked.flatMap(([, conditions]) => conditions.split(' '))
    expect(rules.flatMap((r) => r.conditions ?? []).filter((c) => !sampled.includes(c))).toEqual([])
  })

  it('call nothing allowed that they also exclude', () => {
    const against = rules.flatMap((r) =>
      cartridges.filter((c) => allows(r, c) && excludes(r, c)).map((c) => `${r.disciplines[0]} ${c.id}`),
    )
    expect(against).toEqual([])
  })

  it('allow no cartridge named above the last calibre of a range', () => {
    const above = rules
      .filter((r) => settles(r))
      .flatMap((rule) => {
        const id = rule.disciplines[0] ?? ''
        return rule.any.flatMap((s) => {
          if (!('kind' in s) || s.bullet?.max === undefined) return []
          const text = lastOf[`${id} ${s.kind}`] ?? lastOf[id] ?? rule.calibre?.match(/\.?\d+(?:\.\d+)?/g)?.at(-1) ?? ''
          const last = lasts[text]
          if (!last) return [`${id}: no last calibre for "${text}"`]
          return cartridges
            .filter((c) => covers({ ...rule, any: [s] }, c) && !sameBullet.includes(c.id))
            .filter(({ name }) => {
              const { mm = 0, inch = 0 } = calibreOf(name)
              return mm > last[0] || inch > last[1]
            })
            .map((c) => `${id} ${c.id}`)
        })
      })
    expect(above).toEqual([])
  })
})

describe('what is said against a cartridge', () => {
  it.each([
    // outside the stated calibre
    ['issf-50m-rifle-prone', '223-rem', 'calibre'],
    ['bds-1201', '45-auto', 'calibre'],
    ['bds-1202', '32-s-w-long', 'calibre'],
    ['issf-300m-rifle-prone', '338-lapua-mag', 'calibre'],
    ['bds-3112', '308-win', 'calibre'],
    // of that calibre, but not in a closed list
    ['bds-1201', '32-s-w-long', 'cartridge'],
    ['bds-1201', '22-long-rifle', 'cartridge'],
    ['bds-1202', '9-mm-luger', 'cartridge'],
    ['bds-1202', '38-special', 'cartridge'],
    ['bds-1208', '9-mm-luger', 'cartridge'],
    ['bds-1211', '32-s-w-long', 'cartridge'],
    // left out by name, a pellet, and above a limit that stands beside another
    ['issf-300m-rifle-prone', '8-15-x-46-r', 'cartridge'],
    ['issf-300m-rifle-prone', '4-5-mm-diabolo', 'cartridge'],
    ['bds-3117', '7-mm-rem-mag', 'cartridge'],
    ['bds-3117', '338-lapua-mag', 'calibre'],
    ['bds-3117', '6-5-x-55-se', 'calibre'],
    ['nraa-1000-yd-benchrest-heavy', '10-mm-auto', 'cartridge'],
    // the rule states no calibre
    ['fftir-831-vitesse-reglementaire', '357-magnum', 'cartridge'],
    // allowed, of an allowed size but another kind, and a rule that was not read
    ['issf-50m-rifle-prone', '22-long-rifle', undefined],
    ['issf-300m-rifle-prone', '32-s-w-long', undefined],
    ['fftir-300-carabine-standard-300m', '45-auto', undefined],
  ])('%s with %s: %s', (discipline, id, expected) => {
    const rule = rules.find((r) => r.disciplines.includes(discipline))
    const c = findById(cartridges, id)
    expect(c && rule && objectionTo(rule, c)).toBe(expected)
  })

  it('nothing against one within the limits', () => {
    const against = rules.flatMap((r) =>
      cartridges.filter((c) => covers(r, c) && objectionTo(r, c)).map((c) => `${r.disciplines[0]} ${c.id}`),
    )
    expect(against).toEqual([])
  })

  it('reads each stated range as the limits of its rule: the common cartridges they cover lie within it', () => {
    const other = rules.filter(({ calibre = '', ...r }) => {
      const covered = cartridges.filter((c) => c.common && covers(r, c))
      return /[–<>≤≥]/.test(calibre) && !covered.every((c) => withinStated(calibre, c))
    })
    // .44 Special for 44 S&W Special, .38 for a bullet of .357, a limit for air rifles only, and original calibres below the limit
    expect(other.map((r) => r.disciplines[0])).toEqual([
      'dsu-lel-1',
      'nsra-light-sport-rifle',
      'dgi-grov-15m',
      'fros-ordonnantie-100m-grendel',
    ])
  })
})

it('knows by name each discipline whose rule takes a shot cartridge as one with holes wider than a bullet', () => {
  const shot = cartridges.filter((c) => c.kind === 'shot')
  const ids = rules.filter((r) => shot.some((c) => covers(r, c))).flatMap((r) => r.disciplines)
  expect(ids.length).toBeGreaterThan(0)
  expect(ids.filter((id) => !isWideBore(findById(disciplines, id) ?? { name: '' }))).toEqual([])
  expect(isWideBore(findById(disciplines, 'issf-25m-pistol') ?? { name: 'musket' })).toBe(false)
})

it('knows the musket and matchlock matches of the MLAIC by their names, and none of its rifle matches', () => {
  const wide = disciplines.filter((d) => d.federation === 'mlaic' && isWideBore(d)).map((d) => d.id)
  expect(wide.toSorted()).toEqual(['mlaic-1-miquelet', 'mlaic-14-tanegashima', 'mlaic-16-hizadai', 'mlaic-28-tanzutsu'])
  expect(isWideBore(findById(disciplines, 'rfedeto-mlaic-miguelete') ?? { name: '' })).toBe(true)
})
