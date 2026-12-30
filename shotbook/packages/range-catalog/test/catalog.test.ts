import { readdirSync, readFileSync } from 'node:fs'
import { type ScoringFace, scoreShot } from '@rangefoundry/shot-groups'
import { describe, expect, it } from 'vitest'
import {
  type Cartridge,
  cartridgesNamedIn,
  cartridgesOf,
  type Discipline,
  disciplinesFor,
  disciplinesNaming,
  exactFor,
  type FaceRing,
  findById,
  loadCartridgeRules,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
} from '../src/index.ts'
import { covers } from '../src/rules.ts'

const [cartridges, faces, disciplines, federations, rules] = await Promise.all([
  loadCartridges(),
  loadTargetFaces(),
  loadDisciplines(),
  loadFederations(),
  loadCartridgeRules(),
])

const ids = (records: readonly { id: string }[]) => new Set(records.map((r) => r.id))

const heightOf = (ring: FaceRing) => (ring.height ?? ring.diameter).value

it('counts tenths only in disciplines whose faces can all do them', () => {
  const inTenths = disciplines.filter((d) => d.tenths)
  expect(inTenths).toHaveLength(59)
  for (const { id, targets } of inTenths)
    for (const t of targets) expect(findById(faces, t.faceId)?.decimal, id).toBe(true)
})

it('marks as estimates only sizes the cartridge has', () => {
  for (const { id, origin, sheet, caseLength, overallLength, bulletDiameter } of cartridges) {
    const own = { ...sheet?.values, L3: caseLength, L6: overallLength, G1: bulletDiameter }
    const sizes = Object.entries(own).flatMap(([symbol, value]) => (value === undefined ? [] : [symbol]))
    expect(sizes, id).toEqual(expect.arrayContaining(origin?.estimates ?? []))
  }
})

describe('data', () => {
  it('loads every kind once', async () => {
    expect([cartridges.length, faces.length, disciplines.length, federations.length]).toEqual([661, 295, 1926, 85])
    expect(await loadCartridges()).toBe(cartridges)
  })

  it('keeps the kind, the mark of a common one and the aliases of the cartridges', () => {
    const of = (key: 'kind' | 'common' | 'aliases') => cartridges.filter((c) => c[key] !== undefined).length
    expect([of('kind'), of('common'), of('aliases'), cartridges.flatMap((c) => c.aliases ?? []).length]).toEqual([
      649, 86, 333, 524,
    ])
  })

  it('has unique ids in each kind', () => {
    for (const records of [cartridges, faces, disciplines, federations]) expect(ids(records).size).toBe(records.length)
  })

  it('refers only to records it holds', () => {
    const feds = ids(federations)
    for (const face of faces) expect(feds, face.id).toContain(face.federation)
    for (const d of disciplines) {
      expect(feds, d.id).toContain(d.federation)
      for (const t of [...d.targets, ...(d.earlier ?? [])])
        expect(
          findById(faces, t.faceId)?.events.map((e) => e.id),
          d.id,
        ).toContain(t.eventId)
    }
  })

  it('lists the rings of every face outer to inner, each smaller and worth more', () => {
    for (const { id, rings } of faces)
      for (const [i, ring] of rings.entries()) {
        const outer = rings[i - 1]
        if (!outer) continue
        expect(ring.value, id).toBeGreaterThan(outer.value)
        // as wide as the target, while the 1 ends an inch before its edge
        if (id === 'dcra-tr-long-range' && ring.value === 2) continue
        // a ring may be as wide as its sheet, and a long range one is higher than its sheet
        expect(ring.diameter.value, id).toBeLessThanOrEqual(outer.diameter.value)
        const shares = [ring.diameter.value / outer.diameter.value, heightOf(ring) / heightOf(outer)]
        expect(Math.min(...shares), id).toBeLessThan(1)
      }
  })

  it('scores a centred hole on every face at its highest ring; only the BDS Z 6, whose book gives no ring sizes, has none', () => {
    expect(faces.filter((f) => f.rings.length === 0).map((f) => f.id)).toEqual(['bds-z6-50m-symbol'])
    for (const face of faces.filter((f) => f.rings.length > 0)) {
      const scoring: ScoringFace = face
      const bull = face.bulls?.[0]
      const at = bull ? { x: bull.x.value * 1e-3, y: bull.y.value * 1e-3 } : { x: 0, y: 0 }
      expect(scoreShot(scoring, at, 0.0045).value, face.id).toBe(Math.max(...face.rings.map((r) => r.value)))
    }
  })
})

it('scores the precision stage of each Kombi and of its percussion counterpart also in the discipline that has just this stage', () => {
  const pairs = disciplines.flatMap((d) => d.targets.flatMap((t) => (t.alsoScoredAs ? [{ d, t }] : [])))
  expect(pairs).toHaveLength(39)
  for (const { d, t } of pairs) {
    const alone = findById(disciplines, t.alsoScoredAs ?? '')
    expect(alone?.targets, d.id).toMatchObject([{ faceId: t.faceId, shots: t.shots }])
    // 6142 with 6141, 1101 with 1001, 2801 with 2001
    const number = d.number ?? ''
    expect(alone?.number, d.id).toBe(
      number.startsWith('61') ? number.replace(/2$/, '1') : number.replace(/^(.)./, '$10'),
    )
  }
})

it('keeps the DSB entries that stood for several, hidden, with an exact one for each of their numbers', () => {
  // saved sessions and favourites point to them
  const old = [
    'dsb-gewehr-10m',
    'dsb-gewehr-15m',
    'dsb-gewehr-50m',
    'dsb-gewehr-50m-gk',
    'dsb-gewehr-100m',
    'dsb-gewehr-100m-gk',
    'dsb-gewehr-300m',
    'dsb-10m-pistole',
    'dsb-25m-pistole-revolver',
  ]
  for (const id of old) {
    const entry = findById(disciplines, id)
    expect(entry?.hidden, id).toBe(true)
    const exact = exactFor(id, disciplines)
    expect(new Set(exact.map((d) => d.number)), id).toEqual(new Set(entry?.number?.split('/')))
    // one that counted tenths would change the rings of a session that takes it
    expect(exact.filter((d) => d.tenths !== entry?.tenths).map((d) => d.id)).toEqual([])
  }
  expect(exactFor('dsb-luftgewehr-10m-40', disciplines)).toEqual([])
})

it('has the BDS disciplines on the targets the handbook names', () => {
  const on = new Map<string, number>()
  for (const { targets } of disciplines.filter((d) => d.federation === 'bds' && !d.hidden))
    for (const id of new Set(targets.map((t) => t.faceId))) on.set(id, (on.get(id) ?? 0) + 1)
  expect(Object.fromEntries(on)).toEqual({
    'bdmp-nr1-100m': 44,
    'bds-z2-50m-zf': 10,
    'bds-z4-100m-zf': 3,
    'bds-z6-50m-symbol': 2,
    'bds-z8-300m-zf': 4,
    'bds-z9-25m-kurzwaffe': 64,
    'bkv-speed': 34,
    'bds-z15-speed-klein': 3,
    'bds-z18-pg': 5,
    'bds-z19-300m-pg': 2,
    'bds-z20-25m-intervall': 13,
    'bds-z21-25m-buechse': 28,
    'issf-10m-air-pistol': 3,
    'issf-10m-air-rifle': 2,
    'issf-25m-precision-50m-pistol': 14,
    'issf-50m-rifle': 2,
    'issf-300m-rifle': 3,
  })
})

describe('the corrected shot counts', () => {
  // the VdRBw ones added up two targets to choose from; the others gave no count
  it.each([
    ['vdrbw-g-h-1', 60],
    ['vdrbw-g-rm-1', 30],
    ['bdmp-dg-3-100m', 50],
    ['dsb-25m-grosskaliber-38', 40],
    ['nra-uk-black-powder-short', 20],
  ])('%s has %d shots', (id, shots) => {
    expect(findById(disciplines, id)?.targets.reduce((n, t) => n + (t.shots ?? 0), 0)).toBe(shots)
  })
})

describe('the cartridge rules', () => {
  it('give a discipline one rule at most, for disciplines and cartridges of the catalogue', () => {
    const listed = rules.flatMap((r) => r.disciplines)
    expect(new Set(listed).size).toBe(listed.length)
    expect(listed.filter((id) => !findById(disciplines, id))).toEqual([])
    const named = rules.flatMap((r) => r.any.flatMap((s) => ('cartridges' in s ? s.cartridges : (s.except ?? []))))
    expect(named.filter((id) => !findById(cartridges, id))).toEqual([])
  })

  it('lead to a cartridge from every discipline but the BDS ones for loose powder and ball', () => {
    const empty = rules.filter((r) => !cartridges.some((c) => covers(r, c)))
    expect(empty.map((r) => r.calibre)).toEqual([
      '≥ .30 / 7.62 mm, ≤ .69 / 17.5 mm',
      '≥ .36 / 9.14 mm, ≤ .45 / 11.63 mm',
    ])
  })
})

describe('the sheet of every face', () => {
  it('has the size of its A format', () => {
    const isoA = { A3: [420, 297], A4: [297, 210], A5: [210, 148] }
    for (const { id, paper } of faces) {
      if (!paper?.format || paper.format === 'other') continue
      const sides = [paper.width.value, paper.height.value].toSorted((a, b) => b - a)
      const off = isoA[paper.format].map((mm, i) => Math.abs(mm - (sides[i] ?? 0)))
      expect(Math.max(...off), id).toBeLessThanOrEqual(1)
    }
  })

  it('holds every bull', () => {
    for (const { id, bulls = [], paper } of faces) {
      if (!paper) continue
      const { width, height, x = { value: 0 }, y = { value: 0 } } = paper
      const off = bulls.filter(
        (b) => 2 * Math.abs(b.x.value - x.value) > width.value || 2 * Math.abs(b.y.value - y.value) > height.value,
      )
      expect(off, id).toEqual([])
    }
  })

  it('keeps the bulls clear of each other', () => {
    for (const { id, bulls = [], rings } of faces) {
      const size = Math.max(...rings.map((r) => Math.max(r.diameter.value, heightOf(r))))
      // upright squares are clear when one axis parts them, the others when their circles are
      const gap = rings[0]?.shape === 'square' ? Math.max : Math.hypot
      const near = bulls.filter((b, i) =>
        bulls.slice(0, i).some((c) => gap(Math.abs(b.x.value - c.x.value), Math.abs(b.y.value - c.y.value)) < size),
      )
      expect(near, id).toEqual([])
    }
  })

  it('has its black on adjacent rings, the outermost as wide as the black', () => {
    for (const { id, rings, blackDiameter } of faces) {
      const black = rings.flatMap((r, i) => (r.fill === 'black' ? [i] : []))
      const [first] = black
      if (first === undefined) continue
      expect(black, id).toEqual(black.map((_, k) => first + k))
      expect(rings[first]?.diameter.value, id).toBe(blackDiameter.value)
    }
  })
})

describe('the 1 point square of the Spanish F-Class faces', () => {
  it.each([
    ['rfedeto-fclass-rimfire-50m', 45],
    ['rfedeto-fclass-rimfire-100m', 100],
    ['rfedeto-fclass-rimfire-200m', 300],
    ['rfedeto-fclass-200m', 350],
  ])('scores a hit in it on %s as 1, outside it 0', (id, side) => {
    const face = findById(faces, id)
    if (!face) throw new Error(`no face ${id}`)
    const scoring: ScoringFace = face
    const at = (share: number) => (share * side * 1e-3) / 2
    // the corner is outside ring 2 on every face
    expect(scoreShot(scoring, { x: at(0.95), y: at(0.95) }, 0).value).toBe(1)
    expect(scoreShot(scoring, { x: at(1.05), y: 0 }, 0).value).toBe(0)
    expect(scoreShot(scoring, { x: 0, y: at(1.05) }, 0).value).toBe(0)
  })
})

describe('the links of the federations', () => {
  it('has a website for each but the Bayerischer Soldatenbund, which has none, and the WBSF, whose has no https', () => {
    expect(federations.filter((f) => !f.website).map((f) => f.id)).toEqual(['bsb', 'wbsf'])
  })

  it('has only https links', () => {
    const links = federations.flatMap((f) => [f.website, f.rules]).filter((l) => l !== undefined)
    expect(links.filter((l) => !l.startsWith('https://'))).toEqual([])
  })
})

describe('the oval BDMP faces and the WA1500-27E', () => {
  it.each(['bdmp-1500', 'bdmp-1500-reduced', 'wa1500-27e', 'bdmp-epp', 'bdmp-pp1'])(
    'scores a hit on %s beside the straight side of the outer ring, where an ellipse would miss it',
    (id) => {
      const face = findById(faces, id)
      const outer = face?.rings.find((r) => r.shape === 'stadium')
      if (!face || !outer?.height) throw new Error(`no oval face ${id}`)
      const scoring: ScoringFace = face
      const [x, y] = [outer.diameter.value * 0.49e-3, (outer.height.value - outer.diameter.value) * 0.49e-3]
      expect(scoreShot(scoring, { x, y }, 0).value).toBe(outer.value)
    },
  )
})

const size = (r: Pick<FaceRing, 'diameter' | 'height'>) => `${r.diameter.value}x${(r.height ?? r.diameter).value}`

describe('the sizes of the corrected faces in their rule books', () => {
  // width x height in mm: the paper, the black and how far its centre lies above the rings', the zones outer to inner
  it.each([
    ['bdmp-1500', '580x1120', '560x840 at -117', '400x600 300x450 200x300 100x150 50x75'],
    ['bdmp-1500-reduced', '300x630', '285x420 at -58', '200x300 150x225 100x150 50x75 27x40'],
    ['wa1500-27e', '570x990', '550x720 at -57', '400x600 300x450 200x300 100x150 50x75'],
    ['bdmp-epp', '450x760', '370x590 at 0', '370x590 270x445 180x300 85x150'],
    ['bdmp-pp1', '450x770', '450x760 at 0', '450x770 450x760 360x607.5 270x455 180x302.5 90x150 50x50'],
    ['bdmp-npa', '435x770', '0x0 at 0', '435x770 300x300 160x160 80x80 50x50'],
    [
      'bdmp-long-range-palma',
      '3048x1828.8',
      '1117.6x1117.6 at 0',
      '3048x1828.8 1981.2x1981.2 1524x1524 1117.6x1117.6 762x762 508x508 254x254',
    ],
    ['bdmp-nr3', '420x297', '60x60 at 0', '90x90 70x70 50x50 30x30 20x20'],
    ['bdmp-nr4', '420x297', '180x180 at 0', '180x180 140x140 100x100 60x60 30x30'],
  ])('are those of %s', (id, paper, black, zones) => {
    const face = findById(faces, id)
    if (!face?.paper) throw new Error(`no face ${id} with a paper`)
    const inner = face.innerTen ? [face.innerTen] : []
    expect(size({ diameter: face.paper.width, height: face.paper.height })).toBe(paper)
    const { blackDiameter: diameter, blackHeight: height = diameter, blackY } = face
    expect(`${size({ diameter, height })} at ${blackY?.value ?? 0}`).toBe(black)
    expect([...face.rings, ...inner].map(size).join(' ')).toBe(zones)
  })
})

describe('the BDMP faces with a square black', () => {
  it.each(['bdmp-nr3', 'bdmp-nr4'])(
    'draws %s square and leaves it out of the photo search, which looks for a round black',
    (id) => {
      const face = findById(faces, id)
      expect([face?.blackShape, face?.photoSearch]).toEqual(['square', false])
    },
  )
})

describe('the faces whose lowest zone is the rest of the sheet', () => {
  // mm from the centre
  it.each([
    ['bdmp-pp1', 0, 0, 10],
    ['bdmp-pp1', 0, 370, 6],
    ['bdmp-pp1', 200, 370, 5],
    ['bdmp-pp1', -200, -370, 5],
    ['bdmp-pp1', 235, 0, 0],
    ['bdmp-npa', 0, 0, 5],
    ['bdmp-npa', 140, 0, 3],
    ['bdmp-npa', 200, 0, 2],
    ['bdmp-npa', 0, -380, 2],
    ['bdmp-npa', 230, 0, 0],
    ['bdmp-long-range-palma', 0, 0, 10],
    ['bdmp-long-range-palma', 980, 0, 6],
    ['bdmp-long-range-palma', 1200, 0, 5],
    ['bdmp-long-range-palma', 1500, 900, 5],
    ['bdmp-long-range-palma', 0, 940, 0],
    // its 1 ends an inch before the edge of the target, its rings 2 and 3 do not
    ['dcra-tr-long-range', 1150, 850, 1],
    ['dcra-tr-long-range', 1210, 0, 2],
    ['dcra-tr-long-range', 0, 905, 3],
    ['dcra-tr-long-range', 1210, 905, 0],
    // its outer zone is the board: a half circle on top, square below
    ['bdmp-bc-1', 0, 376, 5],
    ['bdmp-bc-1', 158, 310, 5],
    ['bdmp-bc-1', 215, 368, 0],
    ['bdmp-bc-1', 215, -368, 5],
    ['bdmp-bc-1', 235, 0, 0],
  ])('scores a 9 mm hole on %s at %d, %d as %d', (id, x, y, value) => {
    const face = findById(faces, id)
    if (!face) throw new Error(`no face ${id}`)
    const scoring: ScoringFace = face
    expect(scoreShot(scoring, { x: x * 1e-3, y: y * 1e-3 }, 0.009).value).toBe(value)
  })
})

// Keys of vendor, provenance or link data; none may appear in a data file, and no value may be a link. Only a federation has its website and rules.
const vendorKeys = /^(manufacturer|productNumber|website|url|price|publisher|provenance|sources?|terms)$/i
const link = /https?:|www\./i

function vendorProblems(value: unknown, path: string): string[] {
  if (typeof value === 'string') return link.test(value) ? [`${path}: link "${value}"`] : []
  if (value === null || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, item]) => [
    ...(vendorKeys.test(key) ? [`${path}.${key}: vendor or source key`] : []),
    ...vendorProblems(item, `${path}.${key}`),
  ])
}

describe('vendorProblems', () => {
  it('finds no vendor key or link in any data file', () => {
    const folder = new URL('../src/data/', import.meta.url)
    const files = readdirSync(folder).filter((f) => f.endsWith('.json'))
    expect(files).toHaveLength(5)
    for (const file of files) {
      const records: Record<string, unknown>[] = JSON.parse(readFileSync(new URL(file, folder), 'utf8'))
      const checked = file === 'federations.json' ? records.map(({ website: _, rules: __, ...rest }) => rest) : records
      expect(vendorProblems(checked, file)).toEqual([])
    }
  })

  it('finds them at any depth', () => {
    expect(vendorProblems([{ a: { url: 'x' }, b: ['see https://example.org'], Website: 1 }], 'f')).toEqual([
      'f.0.a.url: vendor or source key',
      'f.0.b.0: link "see https://example.org"',
      'f.0.Website: vendor or source key',
    ])
  })
})

const named = (name: string) =>
  cartridgesNamedIn({ ...(disciplines[0] as Discipline), name }, cartridges).map((c) => c.id)

describe('cartridgesNamedIn', () => {
  it('finds a cartridge by its name or an alias, whole words only', () => {
    expect(named('Carabine militaire match .22 LR')).toEqual(['22-long-rifle'])
    expect(named('Europäischer Präzisions Parcours .223 Rem.')).toEqual(['223-rem'])
    expect(named('Service rifle 308 Winchester or 223 Rem')).toEqual(['223-rem', '308-win'])
    expect(named('1223 Remington')).toEqual([])
  })

  it('takes the longer of two names and no bare number', () => {
    expect(named('Freie Klasse .32 S&W long')).toEqual(['32-s-w-long'])
    expect(named('Kurzwaffe 36')).toEqual([])
    expect(named('MD Revolver bis .38')).toEqual([])
  })
})

const naming = (id: string) => {
  const cartridge = findById(cartridges, id)
  return cartridge && disciplinesNaming(cartridge, cartridges, disciplines).map((d) => d.id)
}

describe('disciplinesNaming', () => {
  it('finds the disciplines of a cartridge, not those of a shorter name in it', () => {
    expect(naming('32-s-w-long')).toEqual(['bkv-1015', 'bkv-1115', 'bds-1015', 'bds-1115'])
    expect(naming('32-s-w')).toEqual([])
    expect(naming('22-long-rifle')).toHaveLength(124)
  })

  it('leaves out the pellets, whose names are those of the guns', () => {
    expect(naming('4-5-mm-diabolo')).toEqual([])
    expect(named('Luftgewehr stehend')).toEqual([])
  })
})

const cartridgesFor = (id: string) => {
  const rule = rules.find((r) => r.disciplines.includes(id))
  return rule ? cartridgesOf(rule, cartridges) : []
}
const pellets = (id: string) => cartridgesFor(id).flatMap((c) => (c.kind === 'air' ? [c.id] : []))
const fitsOf = (id: string, place?: (d: Discipline) => number) =>
  disciplinesFor(findById(cartridges, id) as Cartridge, { cartridges, rules, disciplines }, place)
const shotWith = (id: string) => fitsOf(id).map((f) => f.discipline.id)

const near = (d: Discipline) => (d.federation === 'dsu' ? 0 : 1)

describe('disciplinesFor', () => {
  it('tells the disciplines that allow a cartridge from those whose rules ask for more', () => {
    const fits = fitsOf('9-mm-luger')
    const allowed = fits.filter((f) => f.allowed)
    expect(allowed.length).toBeGreaterThan(50)
    expect(fits.length - allowed.length).toBeGreaterThan(50)
    expect(allowed.every((f) => f.rule?.read && !f.rule.conditions)).toBe(true)
  })

  it('calls one that C.I.P. does not list nowhere allowed where nobody has read what cases the book asks for', () => {
    expect(cartridgesFor('nsf-200m-2x20').filter((c) => c.origin)).toEqual([])
    expect(fitsOf('6-mm-gt').find((f) => f.discipline.id === 'nsf-200m-2x20')?.allowed).toBe(false)
  })

  it('orders by place, then those that name the cartridge, then those for its usual firearm', () => {
    // a pistol with a stock is a pistol shot as a carbine
    const fits = fitsOf('9-mm-luger', near).filter((f) => !/Anschlagschaft|Carbine Kit/.test(f.discipline.name))
    const firearms = ['pistol', undefined, 'rifle']
    const keys = fits.map((f) => `${near(f.discipline)}${f.named ? 0 : 1}${firearms.indexOf(f.discipline.firearm)}`)
    expect(keys).toEqual(keys.toSorted())
  })

  it('puts a pistol with a shoulder stock after the common pistol matches that name the cartridge', () => {
    const pistols = fitsOf('9-mm-luger').filter((f) => f.allowed && f.named && f.discipline.firearm === 'pistol')
    expect(pistols.slice(-2).map((f) => f.discipline.id)).toEqual(['bds-4821', 'bds-4822'])
  })

  it('takes a cartridge into matches for the other firearm only where their rule lists its kind', () => {
    const carbines = [...fitsOf('9-mm-luger'), ...fitsOf('45-auto')].filter((f) => f.discipline.firearm === 'rifle')
    expect(carbines.length).toBeGreaterThan(0)
    expect(carbines.every((f) => f.rule?.any.some((s) => 'cartridges' in s || s.kind === 'handgun'))).toBe(true)
  })

  it('leaves a discipline that only its name links to be checked', () => {
    const id = 'ssaa-field-rifle-rimfire'
    const others = rules.filter((r) => !r.disciplines.includes(id))
    const lr = findById(cartridges, '22-long-rifle') as Cartridge
    const fit = disciplinesFor(lr, { cartridges, rules: others, disciplines }).find((f) => f.discipline.id === id)
    expect(fit).toMatchObject({ allowed: false, named: true, rule: undefined })
  })

  it('finds nothing for a cartridge no rule fits', () => {
    expect(fitsOf('8')).toEqual([])
  })
})

it('lists the cartridges of a rule with the common ones first', () => {
  const common = cartridgesFor('bdmp-1500-carbine').map((c) => c.common ?? 3)
  expect(common.length).toBeGreaterThan(10)
  expect(common).toEqual(common.toSorted((a, b) => a - b))
})

describe('air gun pellets and their disciplines', () => {
  it('are linked by the rules, whatever the names say', () => {
    expect(pellets('issf-10m-moving-target')).toEqual(['4-5-mm-diabolo'])
    expect(pellets('dsu-dlg-1')).toEqual(['4-5-mm-diabolo', '5-5-mm-diabolo'])
    expect(pellets('issf-50m-rifle-prone')).toEqual([])
    // ten of them, of the NSF and the NSRA, also allow .22 lr
    expect(shotWith('4-5-mm-diabolo')).toHaveLength(224)
    expect(shotWith('5-5-mm-diabolo')).toHaveLength(14)
  })

  it('have a gauge in every event, except where the book allows two sizes or names none', () => {
    const open = shotWith('4-5-mm-diabolo').filter((id) =>
      findById(disciplines, id)?.targets.some(
        (t) => !findById(faces, t.faceId)?.events.find((e) => e.id === t.eventId)?.gauge,
      ),
    )
    expect(open.toSorted()).toEqual([
      'dsu-dkrpm',
      'dsu-dlg-1',
      'dsu-dlg-2',
      'dsu-dlhm',
      'dsu-dlhms',
      'dsu-dlrm-1',
      'dsu-dlrm-2',
      'dsu-dlrms',
      'dsu-lg-a1',
      'dsu-lg-ds',
      'dsu-lg-ks-1',
      'dsu-lg-ks-3',
      'dsu-lg-p',
      'dsu-lp-p',
      'oesb-10m-fuenfschuessige-standard',
      'oesb-10m-laufende-scheibe-jugend',
      'oesb-10m-pistole-20',
      'oesb-10m-pistole-40',
      'oesb-10m-pistole-60',
      'oesb-10m-pistole-stehend-aufgelegt',
    ])
  })
})
