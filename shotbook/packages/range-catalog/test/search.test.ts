import { describe, expect, it } from 'vitest'
import {
  type Cartridge,
  disciplineChoice,
  faceChoice,
  findById,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
  search,
} from '../src/index.ts'

const [cartridges, faces, disciplines, federations] = await Promise.all([
  loadCartridges(),
  loadTargetFaces(),
  loadDisciplines(),
  loadFederations(),
])

describe('search', () => {
  const records: Cartridge[] = [
    { id: 'a', name: '308 Norma Mag.' },
    { id: 'b', name: '308 Win.', aliases: ['308 Winchester', '7,62 x 51'] },
    { id: 'c', name: '6,5 × 55 Schwedisch' },
    { id: 'd', name: 'Grüner Ring' },
  ]
  const found = (q: string) => search(records, q).map((r) => r.id)

  it('matches names and aliases by words, ignoring case and punctuation', () => {
    expect(found('winchester')).toEqual(['b'])
    expect(found('7.62x51')).toEqual(['b'])
    expect(found('7 62 51')).toEqual(['b'])
    expect(found('6,5x55')).toEqual(['c'])
    expect(found('6.5 55')).toEqual(['c'])
    expect(found('gruner')).toEqual(['d'])
  })

  it('puts equal names, then prefixes, first', () => {
    expect(found('308')).toEqual(['a', 'b'])
    expect(found('308 win')).toEqual(['b'])
    expect(found('mag')).toEqual(['a'])
    expect(search([...records, { id: 'e', name: 'Magnum 308' }], 'mag').map((r) => r.id)).toEqual(['e', 'a'])
  })

  it('puts common ones first among equally good matches', () => {
    const marked: Cartridge[] = [
      { id: 'x', name: '9 mm A' },
      { id: 'y', name: '9 mm B', common: 2 },
      { id: 'z', name: '9 mm C', common: 1 },
      { id: 'w', name: 'D 9 mm', common: 1 },
    ]
    expect(search(marked, '9mm').map((r) => r.id)).toEqual(['z', 'y', 'x', 'w'])
    expect(search(marked, '9mm a').map((r) => r.id)).toEqual(['x'])
  })

  it('finds nothing for an empty query', () => {
    expect(found(' .,')).toEqual([])
  })

  it('finds the real catalogue by alias and number', () => {
    expect(search(cartridges, '308 winchester')[0]?.name).toBe('308 Win.')
    expect(search(federations, 'issf')[0]?.id).toBe('issf')
    expect(search(disciplines, '2812').map((d) => d.id)).toContain('bds-2812')
  })
})

describe('spelling and word order', () => {
  const rows = [
    { id: '308-win', name: '308 Win.', aliases: ['.308 Winchester'] },
    { id: '7-62x51', name: '7,62 x 51 NATO' },
    { id: '30-06', name: '30-06 Springfield' },
    { id: '9x19', name: '9 x 19 Parabellum', aliases: ['9mm Luger'] },
    { id: '300-win-mag', name: '300 Win. Mag.' },
    { id: 'cafe', name: 'Café Crème' },
    { id: '8x57', name: '8 x 57 IS' },
    { id: 'creedmoor', name: '6.5 Creed-moor' },
  ]
  it.each([
    ['308-win', ['308 win', 'win 308', '.308']],
    ['300-win-mag', ['win 300 mag', 'mag win 300', '300 mag win']],
    ['7-62x51', ['7,62x51', '7.62x51', '7.62 x 51', '7,62 x 51', 'x 7.62 51', '762x51']],
    ['30-06', ['30-06', '30 06', '3006', '06']],
    ['9x19', ['9x19', '9mm']],
    ['cafe', ['CAFE creme', 'café']],
    ['8x57', ['8x57', '8x57is', '8 x 57']],
    ['creedmoor', ['creedmoor']],
  ])('finds only %s for every spelling and order of the words', (id, queries) => {
    for (const q of queries)
      expect(
        search(rows, q).map((r) => r.id),
        q,
      ).toEqual([id])
  })
})

const first = (q: string) => search(cartridges, q)[0]?.name

describe('search of the cartridges', () => {
  it.each(['9mm luger', '9 mm luger', '9mm', '9 mm', '9MM Luger', 'luger 9mm', '9mmluger'])(
    'lists 9 mm Luger first for "%s"',
    (q) => expect(first(q)).toBe('9 mm Luger'),
  )

  it.each([
    ['9x19', '9 mm Luger'],
    ['9 x 19 mm', '9 mm Luger'],
    ['9mm parabellum', '9 mm Luger'],
    ['9 mm Para', '9 mm Luger'],
    ['9 kurz', '9 mm Browning court'],
    ['9 corto', '9 mm Browning court'],
    ['.308', '308 Win.'],
    ['308winchester', '308 Win.'],
    ['7,62x51 NATO', '308 Win.'],
    ['7.62 x 51', '308 Win.'],
    ['7.62mm nato', '308 Win.'],
    ['.223 Remington', '223 Rem.'],
    ['5.56x45', '223 Rem.'],
    ['.22 LR', '22 Long Rifle'],
    ['22lfb', '22 Long Rifle'],
    ['KK', '22 Long Rifle'],
    ['22', '22 Long Rifle'],
    ['17', '17 HMR'],
    ['300 winchester magnum', '300 Win. Mag.'],
    ['3006', '30-06 Spring.'],
    ['40sw', '40 S&W'],
    ['6.5x55 schwedisch', '6,5 x 55 SE'],
    ['7.5x54 francais', '7,5 x 54 MAS'],
    ['7,92x57', '8 x 57 IS'],
  ])('finds "%s" as %s', (q, name) => expect(first(q)).toBe(name))

  it('does not take 300 for the start of 30-06', () => {
    expect(search(cartridges, '300').map((c) => c.name)).not.toContain('30-06 Spring.')
  })

  it('finds something at every key of a name typed with x', () => {
    for (const q of ['9', '9x', '9x1', '9 x ', '9 x 1'])
      expect(search(cartridges, q), q).toContain(findById(cartridges, '9-mm-luger'))
  })
})

describe('search of the pellets', () => {
  it.each([
    ['Diabolo', '4,5 mm Diabolo'],
    ['Luftgewehr', '4,5 mm Diabolo'],
    ['Luftpistole', '4,5 mm Diabolo'],
    ['air rifle', '4,5 mm Diabolo'],
    ['air pistol', '4,5 mm Diabolo'],
    ['.177', '4,5 mm Diabolo'],
    ['LG', '4,5 mm Diabolo'],
    ['lp', '4,5 mm Diabolo'],
    ['4.5 mm', '4,5 mm Diabolo'],
    ['balin', '4,5 mm Diabolo'],
    ['Druckluft', '4,5 mm Diabolo'],
    ['airgun', '4,5 mm Diabolo'],
    ['pellets', '4,5 mm Diabolo'],
    ['5,5 mm', '5,5 mm Diabolo'],
    ['5.5mm', '5,5 mm Diabolo'],
  ])('finds "%s" as %s', (q, name) => expect(first(q)).toBe(name))
})

describe('search of the faces and disciplines', () => {
  it.each(['50m rifle', '50 m rifle', 'rifle 50 metres'])('finds the face for "%s"', (q) =>
    expect(search(faces, q)[0]?.id).toBe('issf-50m-rifle'),
  )

  it('finds the ISSF face by a federation that only its events name, and the 25 m handgun face of that federation', () =>
    expect(search(faces, 'BDS 25 m').map((f) => f.id)).toEqual(
      expect.arrayContaining(['issf-25m-precision-50m-pistol', 'bds-z9-25m-kurzwaffe']),
    ))

  it('finds disciplines whatever the accents, the unit and the order', () => {
    expect(search(disciplines, 'lezac strzalow').map((d) => d.id)).toContain('pzss-ksp-40-lezac')
    // two characters inside a name, which has no spaces
    expect(search(disciplines, '伏射 100m').map((d) => d.id)).toContain('jrsf-big-bore-rifle-prone-100m')
    // the Turkish i without a dot
    for (const q of ['havali tufek', 'HAVALI TÜFEK'])
      expect(search(disciplines, q).map((d) => d.id)).toContain('taf-havali-tufek-10m-u15')
    const ids600 = search(disciplines, 'f-class 600yd').map((d) => d.id)
    expect(ids600).toContain('nra-uk-f-class-600-yd')
    expect(new Set(search(disciplines, '600 yards f class').map((d) => d.id))).toEqual(new Set(ids600))
  })

  it('finds every record by its own name', () => {
    for (const records of [cartridges, faces, disciplines, federations])
      for (const r of records) expect(search([r], r.name), r.id).toEqual([r])
  })
})

describe('the events of a face', () => {
  const rows = [
    { id: 'event', name: 'Big ring', abbreviation: 'NRA', events: [{ name: 'Colt 25 m' }, { name: 'Rifle 1.10' }] },
    { id: 'name', name: 'Old Colt' },
  ]
  const found = (q: string) => search(rows, q).map((r) => r.id)

  it('find it after every match in a name', () => {
    expect(found('colt')).toEqual(['name', 'event'])
    expect(found('nra colt 25m')).toEqual(['event'])
    expect(found('1.10')).toEqual(['event'])
  })

  it('hold the words together, not each its own', () => {
    expect(found('colt rifle')).toEqual([])
    expect(found('colt 1.10')).toEqual([])
  })

  it('find real faces that no name tells, and move no match in a name', () => {
    const nameOnly = faces.map(({ events: _, ...f }) => f)
    const ids = (records: Parameters<typeof search>[0], q: string) =>
      search(records, q).map((r) => faces.find((f) => f.name === r.name)?.id)
    expect(search(nameOnly, 'dienstpistole')).toEqual([])
    expect(ids(faces, 'dienstpistole')).toContain('issf-25m-rapid-fire-pistol')
    for (const q of ['rifle', 'luftpistole', '25m', 'bds', '300 m']) {
      const before = ids(nameOnly, q)
      expect(ids(faces, q).slice(0, before.length), q).toEqual(before)
    }
  })
})

describe('a typed decimal', () => {
  it('is one number, not two', () => {
    const numbers = search(disciplines, '1.10').map((d) => [d.number, d.name].join(' '))
    expect(numbers).toHaveLength(6)
    for (const n of numbers) expect(n).toContain('1.10')
    expect(search(cartridges, '5.56').map((c) => c.name)).toEqual(['223 Rem.', '5,56 Commercial'])
    expect(search(cartridges, '6.5').map((c) => c.name)).not.toContain('6 x 52 R BB2')
  })

  it('finds something before its last digit', () => {
    expect(search(cartridges, '7.6').map((c) => c.name)).toContain('7,62 x 39')
  })
})

describe('other spellings', () => {
  it('takes an umlaut typed as two letters', () => {
    const umlaut = search(disciplines, 'Präzision').map((d) => d.id)
    expect(umlaut.length).toBeGreaterThan(0)
    expect(search(disciplines, 'praezision').map((d) => d.id)).toEqual(umlaut)
    // a name may hold the two letters itself
    expect(search([{ name: 'Duell' }], 'duell')).toHaveLength(1)
  })

  it('knows short names', () => {
    expect(first('338 lm')).toBe('338 Lapua Mag.')
    expect(first('300wm')).toBe('300 Win. Mag.')
  })
})

describe('what shooters type, on the real lists', () => {
  it.each([
    ['30.06', '30-06 Spring.'],
    ['30,06', '30-06 Spring.'],
    ['.30.06 spring', '30-06 Spring.'],
    ['45.70', '45-70 Govt.'],
    ['25.06', '25-06 Rem.'],
    ['30.30', '30-30 Win.'],
    ['6 creedmoor', '6 mm Creedmoor'],
    ['6 creed', '6 mm Creedmoor'],
    ['6.5 creed', '6,5 Creedmoor'],
    ['6 br', '6 mm B.R. Rem.'],
    ['6br', '6 mm B.R. Rem.'],
    ['8x33', '7,92 x 33 kurz'],
    ['9x18', '9 mm Makarov'],
    ['300 wsm', '300 Win. Short Mag.'],
    ['9para', '9 mm Luger'],
    ['9luger', '9 mm Luger'],
    ['6ppc', '6 mm PPC'],
    ['300blackout', '300 AAC Blackout'],
  ])('lists for "%s" %s first', (q, name) => expect(first(q)).toBe(name))

  it('lists a common cartridge first for each of its own names', () => {
    for (const c of cartridges.filter((r) => r.common === 1))
      for (const name of [c.name, ...(c.aliases ?? [])]) expect(first(name), name).toBe(c.name)
  })

  it.each([
    ['luftgewehr', 'issf-10m-air-rifle'],
    ['luftgewehr 10m', 'issf-10m-air-rifle'],
    ['luftpistole', 'issf-10m-air-pistol'],
    ['50 m pistole', 'issf-25m-precision-50m-pistol'],
    ['schnellfeuerpistole', 'issf-25m-rapid-fire-pistol'],
    ['gewehr 300m', 'issf-300m-rifle'],
  ])('lists for "%s" the current face first', (q, id) => expect(search(faces, q)[0]?.id).toBe(id))
})

describe('one slip in a word', () => {
  it.each([
    ['9mm Lugar', '9 mm Luger'],
    ['22 Long Riffle', '22 Long Rifle'],
    ['6.5 creedmore', '6,5 Creedmoor'],
    ['creedmor', '6,5 Creedmoor'],
    ['308 winchetser', '308 Win.'],
  ])('still finds "%s" as %s', (q, name) => expect(first(q)).toBe(name))

  it('is not looked for without `slips`, which finds the same as typed', () => {
    expect(search(cartridges, 'creedmor', undefined, false)).toEqual([])
    expect(search(cartridges, '308', undefined, false)).toEqual(search(cartridges, '308'))
  })

  // the halves of a word are looked for first: its slip may be in either, or between them
  it.each([
    'amuser',
    'muaser',
    'masuer',
    'mauesr',
    'mausre',
    'xauser',
    'maxser',
    'mausex',
    'auser',
    'mauer',
    'mausser',
  ])('finds Mauser for "%s"', (q) => expect(search([{ name: 'Mauser' }], q)).toHaveLength(1))

  it('counts only where nothing matches as typed, once in a word of five letters or more', () => {
    const rows = [{ name: 'Mauser' }, { name: 'Hauser' }, { name: 'Colt' }]
    const found = (q: string) => search(rows, q).map((r) => r.name)
    expect(found('mauser')).toEqual(['Mauser'])
    expect(found('nauser')).toEqual(['Mauser', 'Hauser'])
    expect(found('nauzer')).toEqual([])
    expect(found('bolt')).toEqual([])
  })
})

it.each([
  ['wc', ['38 Special WC', 'Lead Wadcutter']],
  ['wadcutter', ['38 Special WC', 'Lead Wadcutter']],
  ['38 wad-cutter', ['38 Special WC']],
  ['Wad Cutter', ['38 Special WC', 'Lead Wadcutter']],
  ['fmj', ['Vollmantel 124 gr']],
  ['hpbt', ['BTHP Match', 'HPBT MatchKing']],
  ['bthp', ['BTHP Match', 'HPBT MatchKing']],
])('find for "%s" the long and the short names of bullets', (q, names) => {
  const all = ['38 Special WC', 'Lead Wadcutter', 'Vollmantel 124 gr', 'BTHP Match', 'HPBT MatchKing', '30 WCF']
  const found = search(
    all.map((name) => ({ name })),
    q,
  ).map((r) => r.name)
  expect(found.filter((name) => name !== '30 WCF').toSorted()).toEqual(names)
})

describe('words the catalogue has no name for', () => {
  const faceRows = faces.map((f) => faceChoice(f, findById(federations, f.federation)?.abbreviation ?? ''))
  const disciplineRows = disciplines.map((d) =>
    disciplineChoice(d, findById(federations, d.federation)?.abbreviation ?? ''),
  )
  it.each([
    ['Dreistellung', 'issf-50m-rifle-3-positions'],
    ['dreistelung', 'issf-50m-rifle-3-positions'],
    ['KK liegend', 'issf-50m-rifle-prone'],
    ['Gebrauchspistole', 'bdmp-dp-1'],
    ['PPC', 'wa1500-150-shot-course'],
    ['bullseye', 'nra-pistol-20-yd'],
    ['muzzle loader', 'bsb-vorderladerpistole'],
    ['Schrot', 'dsu-lf-3'],
    ['Feldschiessen', 'ssv-feldschiessen-25m'],
    ['Feldschissen', 'ssv-feldschiessen-25m'],
    ['Obligatorisch', 'ssv-obligatorisches-programm-25m'],
    ['Obligatorsch', 'ssv-obligatorisches-programm-25m'],
  ])('find disciplines for "%s"', (q, id) => expect(search(disciplineRows, q).map((d) => d.id)).toContain(id))

  it('find the short names of bullets, and the wadcutter cartridges as before', () => {
    const bullets = [{ name: '38 Special 148 gr WC' }, { name: '9 mm Luger 124 gr FMJ' }]
    expect(search(bullets, '38 wadcutter')).toEqual([bullets[0]])
    expect(search(bullets, 'Vollmantel 9mm')).toEqual([bullets[1]])
    expect(search(cartridges, 'wadcutter').map((c) => c.name)).toEqual(['32 S&W Long Wad Cut.', '38 Spl. Wad Cut.'])
  })

  it('find the shotshells and the Swiss federation', () => {
    expect(first('Schrot')).toBe('Cal. 12')
    expect(search(federations, 'swiss').map((f) => f.id)).toEqual(['ssv'])
  })

  it.each([
    ['KK 50m', 'issf-50m-rifle'],
    ['B-8', 'nra-b-8'],
    ['BR50', 'wrabf-50m'],
    ['air rifle 10m', 'issf-10m-air-rifle'],
    ['pistol 50', 'issf-25m-precision-50m-pistol'],
  ])('list for "%s" the plain face first', (q, id) => expect(search(faceRows, q)[0]?.id).toBe(id))

  it('list for "3x20" the targets it is shot on before those with a number that only starts with 20', () => {
    const found = search(faceRows, '3x20')
    expect(found[0]?.events?.some((e) => e.name.includes('3x20'))).toBe(true)
    const at = (id: string) => found.findIndex((f) => f.id === id)
    expect(at('nra-a-51')).toBeGreaterThan(-1)
    expect(at('assra-3')).toBeGreaterThan(at('nra-a-51'))
  })

  it('list names that hold the words side by side first', () => {
    const names = search(disciplineRows, '3x20').map((d) => d.name)
    const apart = names.findIndex((n) => !/3 ?[x×] ?20/iu.test(n))
    expect(apart).toBeGreaterThan(0)
    expect(names.slice(apart).filter((n) => /3 ?[x×] ?20/iu.test(n))).toEqual([])
  })
})
