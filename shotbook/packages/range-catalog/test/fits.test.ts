import { describe, expect, it } from 'vitest'
import {
  type Cartridge,
  type CartridgeRule,
  type Discipline,
  excludes,
  findById,
  fits,
  loadCartridgeRules,
  loadCartridges,
  loadDisciplines,
  loadTargetFaces,
  type TargetFace,
} from '../src/index.ts'
import { covers } from '../src/rules.ts'

const cartridge = (id: string, kind: NonNullable<Cartridge['kind']>, bullet: number): Cartridge => ({
  id,
  name: id,
  kind,
  bulletDiameter: { value: bullet },
})
const face = (id: string, ...metres: number[]): TargetFace => ({
  id,
  name: id,
  federation: 'fed',
  rings: [{ value: 10, diameter: { value: 50 } }],
  blackDiameter: { value: 50 },
  events: metres.map((m) => ({ id: `${m}`, name: `${m} m`, distance: { value: m * 1000 }, scoring: 'touch' })),
})
const discipline = (id: string, metres: number, faceId?: string): Discipline => ({
  id,
  name: id,
  federation: 'fed',
  distance: { value: metres * 1000, unit: 'm' },
  targets: faceId === undefined ? [] : [{ faceId, eventId: `${metres}` }],
})
const read = { edition: '1', date: '2026', page: '1' }
const lr: CartridgeRule = {
  disciplines: ['smallbore', 'pistol'],
  rule: '1',
  calibre: '.22 lr',
  any: [{ cartridges: ['22-lr'] }],
  read,
}
const service: CartridgeRule = {
  disciplines: ['service'],
  rule: '2',
  calibre: '≥ 9 mm',
  any: [{ kind: 'handgun', bullet: { min: 8.9 } }],
  read,
}
const pellet: CartridgeRule = {
  ...lr,
  disciplines: ['air', 'air-prone'],
  any: [{ kind: 'air', bullet: { max: 4.5 } }],
}
const catalog = {
  cartridges: [
    cartridge('22-lr', 'rimfire', 5.7),
    cartridge('223', 'rifle', 5.7),
    cartridge('45-auto', 'handgun', 11.5),
    { ...cartridge('9-luger', 'handgun', 9.03), common: 1 as const },
    { id: 'unknown', name: 'unknown' },
  ],
  faces: [face('rifle', 50), face('precision', 25, 50), face('spare', 25)],
  disciplines: [
    discipline('smallbore', 50, 'rifle'),
    discipline('pistol', 25, 'precision'),
    discipline('service', 25, 'precision'),
    discipline('open', 100),
  ],
  rules: [lr, service],
}

const reason = (rule: CartridgeRule) =>
  fits('cartridgeId', { disciplineId: 'service' }, [], { ...catalog, rules: [rule] }).map((f) => f.reason)

describe('fits', () => {
  it('gives nothing when nothing is set', () => {
    expect(fits('cartridgeId', {}, [{ cartridgeId: '223' }], catalog)).toEqual([])
  })

  it('goes from a discipline to its cartridges, face and distance', () => {
    const set = { disciplineId: 'service' }
    expect(fits('cartridgeId', set, [], catalog)).toEqual([
      { reason: 'rules', by: ['disciplineId'], values: ['9-luger', '45-auto'] },
    ])
    expect(fits('faceId', set, [], catalog)).toEqual([{ reason: 'fits', by: ['disciplineId'], values: ['precision'] }])
    expect(fits('distance', set, [], catalog)).toEqual([{ reason: 'fits', by: ['disciplineId'], values: ['25'] }])
  })

  it('does not say that the rules allow what they ask more for, or what was not read in the book', () => {
    const { read: _, ...unread } = service
    expect(reason(service)).toEqual(['rules'])
    expect(reason(unread)).toEqual(['limits'])
    expect(reason({ ...service, conditions: ['original'] })).toEqual(['limits'])
  })

  it('links a face for air guns to cartridges only through the discipline', () => {
    const disciplines = ['air', 'air-prone', 'pistol'].map((id) => discipline(id, 10, 'air'))
    const air = {
      cartridges: [...catalog.cartridges, cartridge('pellet', 'air', 4.5)],
      faces: [face('air', 10)],
      disciplines,
      rules: [lr, pellet],
    }
    const onFace = fits('cartridgeId', { faceId: 'air', distance: 10 }, [], air)
    expect(onFace.flatMap((f) => f.values)).toEqual(['pellet'])
    expect(fits('faceId', { cartridgeId: '22-lr' }, [], air)).toEqual([])
    expect(fits('cartridgeId', { faceId: 'air', disciplineId: 'pistol' }, [], air)[0]?.values).toEqual(['22-lr'])
  })

  it('goes from a face to its disciplines, their cartridges and its distances', () => {
    const set = { faceId: 'precision' }
    const by = ['faceId']
    expect(fits('disciplineId', set, [], catalog)).toEqual([{ reason: 'fits', by, values: ['pistol', 'service'] }])
    // the common one, then the one a rule names, then one only of an allowed size
    expect(fits('cartridgeId', set, [], catalog)).toEqual([
      { reason: 'fits', by, values: ['9-luger', '22-lr', '45-auto'] },
    ])
    expect(fits('distance', set, [], catalog)).toEqual([{ reason: 'fits', by, values: ['25', '50'] }])
  })

  it('goes from a cartridge to its disciplines and their faces, not to distances', () => {
    const set = { cartridgeId: '22-lr' }
    const by = ['cartridgeId']
    expect(fits('disciplineId', set, [], catalog)).toEqual([{ reason: 'fits', by, values: ['smallbore', 'pistol'] }])
    expect(fits('faceId', set, [], catalog)).toEqual([{ reason: 'fits', by, values: ['rifle', 'precision'] }])
    expect(fits('distance', set, [], catalog)).toEqual([])
  })
})

describe('the order of fits', () => {
  it('puts what fits more of the set values higher', () => {
    const set = { cartridgeId: '22-lr', faceId: 'precision', distance: 25 }
    expect(fits('disciplineId', set, [], catalog)).toEqual([
      { reason: 'fits', by: ['cartridgeId', 'faceId', 'distance'], values: ['pistol'] },
      { reason: 'fits', by: ['faceId', 'distance'], values: ['service'] },
      { reason: 'fits', by: ['cartridgeId'], values: ['smallbore'] },
    ])
  })

  it('keeps the faces of the chosen discipline first at another distance', () => {
    const set = { disciplineId: 'smallbore', cartridgeId: '9-luger', distance: 25 }
    expect(fits('faceId', set, [], catalog)[0]).toEqual({ reason: 'fits', by: ['disciplineId'], values: ['rifle'] })
  })

  it('lists what the set cartridge is not allowed for last in its section', () => {
    const set = { cartridgeId: '45-auto', faceId: 'precision' }
    const rules = [{ ...lr, disciplines: ['pistol'] }]
    const disciplines = ['pistol', 'free'].map((id) => discipline(id, 25, 'precision'))
    expect(fits('disciplineId', set, [], { ...catalog, disciplines, rules })).toEqual([
      { reason: 'fits', by: ['faceId'], values: ['free', 'pistol'] },
    ])
  })

  it('counts what was shot together before, first among those that fit as much', () => {
    const history = [{ cartridgeId: '45-auto', faceId: 'precision', distance: 25 }]
    expect(fits('cartridgeId', { faceId: 'precision' }, history, catalog)[0]?.values[0]).toBe('45-auto')
    expect(fits('cartridgeId', { disciplineId: 'open', distance: 25 }, history, catalog)).toEqual([
      { reason: 'before', by: ['distance'], values: ['45-auto'] },
    ])
    expect(fits('distance', { cartridgeId: '45-auto' }, history, catalog)).toEqual([
      { reason: 'before', by: ['cartridgeId'], values: ['25'] },
    ])
  })

  it('links a cartridge to no distance by the catalogue', () => {
    expect(fits('cartridgeId', { distance: 25 }, [], catalog)).toEqual([])
  })

  it('names each entry once', () => {
    const set = { cartridgeId: '22-lr', disciplineId: 'pistol', distance: 50 }
    const ids = fits('faceId', set, [{ faceId: 'precision', distance: 50 }], catalog).flatMap((f) => f.values)
    expect(ids.toSorted()).toEqual(['precision', 'rifle'])
  })
})

const excludedBy = (rule: CartridgeRule, id: string) => {
  const c = findById(catalog.cartridges, id)
  return c && excludes(rule, c)
}

describe('excludes', () => {
  it('is sure only of another name or size', () => {
    expect(['22-lr', '223', 'unknown'].map((id) => excludedBy(lr, id))).toEqual([false, true, true])
    expect(['22-lr', '45-auto', 'unknown'].map((id) => excludedBy(service, id))).toEqual([true, false, false])
  })

  it('does not judge by the kind of cartridge, but for a pellet', () => {
    expect(excludes(service, cartridge('rifle', 'rifle', 9.3))).toBe(false)
    expect(excludes(service, cartridge('pellet', 'air', 9.3))).toBe(true)
  })
})

const [cartridges, faces, disciplines, rules] = await Promise.all([
  loadCartridges(),
  loadTargetFaces(),
  loadDisciplines(),
  loadCartridgeRules(),
])
const real = { cartridges, faces, disciplines, rules }

describe('the real catalogue', () => {
  it('puts .22 lr first for a smallbore discipline', () => {
    expect(fits('cartridgeId', { disciplineId: 'issf-50m-rifle-prone' }, [], real)).toEqual([
      { reason: 'rules', by: ['disciplineId'], values: ['22-long-rifle'] },
    ])
  })

  it('lists the common cartridges of a long section first', () => {
    const [section] = fits('cartridgeId', { disciplineId: 'issf-300m-rifle-prone' }, [], real)
    expect(section?.values.length).toBeGreaterThan(50)
    expect(section?.values.slice(0, 12)).toContain('308-win')
  })

  it('goes from a face at another distance than its own to the cartridges of its disciplines', () => {
    expect(fits('cartridgeId', { faceId: 'bdmp-nr6', distance: 25 }, [], real)).toEqual([
      { reason: 'fits', by: ['faceId'], values: ['22-long-rifle'] },
    ])
  })
})

const common = cartridges.filter((c) => c.common)
const ruleOf = new Map(rules.flatMap((rule) => rule.disciplines.map((id) => [id, rule] as const)))

/** The cartridges marked as belonging to `disciplineId`, after each common one was shot in it at an odd distance too. */
function markedFor(disciplineId: string): Set<string> {
  const set = { disciplineId, distance: 33 }
  const history = common.map((c) => ({ ...set, cartridgeId: c.id }))
  const marked = fits('cartridgeId', set, history, real).filter((f) => f.reason === 'rules' || f.reason === 'limits')
  return new Set(marked.flatMap((f) => f.values))
}

describe('the cartridges of a discipline', () => {
  it('says to check one that C.I.P. does not list where nobody has read what cases the book asks for', () => {
    const offered = fits('cartridgeId', { disciplineId: 'nsf-200m-2x20' }, [], real)
    expect(offered.filter((f) => f.values.includes('6-mm-gt')).map((f) => f.reason)).toEqual(['limits'])
  })

  it('marks every common one its rules cover, and none they do not', () => {
    const wrong = disciplines.flatMap(({ id }) => {
      const rule = ruleOf.get(id)
      const marked = markedFor(id)
      return common.filter((c) => marked.has(c.id) !== (rule !== undefined && covers(rule, c))).map((c) => [id, c.id])
    })
    expect(wrong).toEqual([])
  }, 60_000)

  it('marks 9 mm Luger alone in BDS 1224, and what 20xx allow', () => {
    expect([...markedFor('bds-1224')]).toEqual(['9-mm-luger'])
    const rifle = markedFor('bds-20xx-25m-buechse')
    expect(rifle.size).toBe(18)
    expect(['22-long-rifle', '9-mm-luger', '357-magnum', '44-rem-mag'].filter((id) => !rifle.has(id))).toEqual([])
  })

  it('marks 9 mm Luger in the BDS pistol and revolver events 10xx, 1211 and 1214, and in the handgun calibre ones of 21xx', () => {
    const handgun = ['bds-10xx-25m-praezision', 'bds-1211', 'bds-1214']
    const long = ['2101', '2103', '2110', '2111', '2115'].map((n) => `bds-${n}`)
    expect([...handgun, ...long].filter((id) => !markedFor(id).has('9-mm-luger'))).toEqual([])
    // its rule asks for .22 lr
    expect(markedFor('bds-2102').has('9-mm-luger')).toBe(false)
  })

  it('goes by the name of one without a rule', () => {
    const disciplineId = 'ssaa-field-rifle-rimfire'
    const others = rules.filter((r) => !r.disciplines.includes(disciplineId))
    expect(fits('cartridgeId', { disciplineId }, [], { ...real, rules: others })).toEqual([
      { reason: 'fits', by: ['disciplineId'], values: ['22-long-rifle'] },
    ])
  })

  it('goes from a face to the cartridges of its disciplines, where most of these have no rule', () => {
    const values = fits('cartridgeId', { faceId: 'bdmp-long-range' }, [], real).flatMap((f) => f.values)
    expect(values).toContain('308-win')
  })
})

const onB4 = (disciplineId: string) =>
  fits('cartridgeId', { disciplineId, faceId: 'dsu-b4' }, [], real).flatMap((f) => f.values)

describe('air guns in the real catalogue', () => {
  it.each(['issf-10m-air-rifle', 'issf-10m-air-pistol', 'issf-10m-moving-target'])(
    'lists only the pellet for %s',
    (faceId) => {
      expect(fits('cartridgeId', { faceId, distance: 10 }, [], real).flatMap((f) => f.values)).toEqual([
        '4-5-mm-diabolo',
      ])
    },
  )

  it('puts the pellet first for every discipline shot with air guns', () => {
    const air = rules.filter(
      (r) =>
        r.any.length > 0 && r.any.every((s) => 'cartridges' in s && s.cartridges.every((c) => c.endsWith('-diabolo'))),
    )
    const ids = air.flatMap((r) => r.disciplines)
    expect(ids).toHaveLength(206)
    for (const disciplineId of ids)
      expect(fits('cartridgeId', { disciplineId }, [], real)[0]?.values[0], disciplineId).toBe('4-5-mm-diabolo')
  })

  it.each(['dsu-b3', 'dgi-15m-pistol-2000', 'bds-z18-pg'])(
    'lists no pellet for %s, mostly shot with firearms',
    (faceId) => {
      const values = fits('cartridgeId', { faceId }, [], real).flatMap((f) => f.values)
      expect(values).toContain('22-long-rifle')
      expect(values.filter((id) => id.endsWith('-diabolo'))).toEqual([])
    },
  )

  it('puts a cartridge more rules name before one the rules of the face name as well', () => {
    const values = fits('cartridgeId', { faceId: 'bds-z9-25m-kurzwaffe', distance: 25 }, [], real)[0]?.values ?? []
    expect(values.filter((id) => id === '357-magnum' || id === '9-mm-luger')).toEqual(['9-mm-luger', '357-magnum'])
  })

  it('offers no pellet for a firearm discipline, even on a face for air guns', () => {
    expect(onB4('dsu-dkp-1')).toContain('4-5-mm-diabolo')
    expect(onB4('dsu-lrg-1').length).toBeGreaterThan(0)
    expect(onB4('dsu-lrg-1').filter((id) => id.endsWith('-diabolo'))).toEqual([])
  })

  it('goes from the pellet to the faces and disciplines for air guns only', () => {
    const faceIds = fits('faceId', { cartridgeId: '4-5-mm-diabolo' }, [], real).flatMap((f) => f.values)
    expect(faceIds).toContain('issf-10m-air-rifle')
    expect(faceIds).not.toContain('issf-50m-rifle')
    const ids = fits('disciplineId', { cartridgeId: '4-5-mm-diabolo' }, [], real).flatMap((f) => f.values)
    expect(ids).toContain('issf-10m-air-pistol')
    expect(ids).not.toContain('issf-50m-rifle-prone')
  })
})
