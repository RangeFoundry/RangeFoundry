import { Box, Button, Tabs, Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { compareCartridgeNames, disciplinesFor, findById, ownFederation } from '@rangefoundry/range-catalog'
import {
  cartridgeList,
  disciplineList,
  faceList,
  federationList,
  foundRows,
  type Listed,
  type ListKind,
  type ListState,
  RecordList,
  RecordRows,
  useText,
} from '@rangefoundry/range-ui'
import {
  ammunitionOf,
  currentFaceId,
  type Group,
  isListedId,
  type OwnAmmunition,
  ownAmmunition,
  ownWeapons,
  type ShotbookFile,
} from '@rangefoundry/session-model'
import { usesOf } from '@rangefoundry/session-stats'
import { addEnglish, enDiscipline, enProgress, enWeapon } from '@rangefoundry/shotbook-texts'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useCallback, useEffect, useMemo, useState } from 'react'
import { useAmmunitionText } from '../ammunition-text.ts'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { useCartridgeRules, useCartridges, useCatalogue, useFederationPlaces } from '../catalog.ts'
import { FromLink } from '../FromLink.tsx'
import { addressOf, keepList, kindOf, kinds, type LibraryKind, stateOf } from '../library-address.ts'
import { recordLink } from '../library-links.tsx'
import { findListed, type ProductChoice, useAmmunitionList, withOneId } from '../listed-ammunition.ts'
import { useGunList } from '../listed-guns.ts'
import { OwnAmmunitionSheet } from '../OwnAmmunitionSheet.tsx'
import { OwnFaceSheet } from '../OwnFaceSheet.tsx'
import { OwnWeaponSheet } from '../OwnWeaponSheet.tsx'
import { readAddress } from '../read-address.ts'
import { useSettings } from '../settings.tsx'
import { useDisciplinesOf } from '../shot-disciplines.ts'
import { UndoNotice } from '../UndoNotice.tsx'
import { ButtonLink, PageHead, PrintButton } from '../ui.tsx'

addEnglish(enDiscipline)
addEnglish(enProgress)
addEnglish(enWeapon)

export const Route = createFileRoute('/library/')({ component: Library, validateSearch: readAddress })

/** The list of one kind, once its records are loaded, in the state its address holds. */
function List<T extends Listed>({ of, list }: { of: LibraryKind; list: ListKind<T> | undefined }): ReactElement {
  const t = useText()
  const address = Route.useSearch()
  const navigate = Route.useNavigate()
  const state = useMemo(() => stateOf(address), [address])
  if (!list) return <CatalogueLoading />
  // a letter typed is no step to go back to; only another page starts at its top
  const change = (next: ListState, typing: boolean) =>
    void navigate({ search: addressOf(of, next), replace: typing, resetScroll: next.page !== state.page && !typing })
  return (
    <RecordList
      kind={list}
      state={state}
      onChange={change}
      link={(r) => recordLink(of, r)}
      action={<PrintButton of={{ list: list.label, found: () => foundRows(list, state, t) }} />}
    />
  )
}

/** The order by name in `language`. */
const byName =
  (language: string) =>
  (a: { name: string }, b: { name: string }): number =>
    a.name.localeCompare(b.name, language, { numeric: true })

/** `list` with what the user has used, by the ids `idsOf` gives for a group of `file`, as theirs, the last used first; after it those of their own they have not used, by name. */
function useYours<T extends Listed & { federation?: string }>(
  list: ListKind<T> | undefined,
  idsOf: (group: Group) => readonly (string | undefined)[],
  file: ShotbookFile,
): ListKind<T> | undefined {
  const t = useText()
  return useMemo(() => {
    if (!list) return list
    const uses = usesOf(file.sessions, idsOf)
    const unused = list.records
      .filter((r) => (r.own ?? r.federation === ownFederation) && !uses.has(r.id))
      .toSorted(byName(t.language))
      .map((r) => r.id)
    return {
      ...list,
      yours: [...uses.keys(), ...unused],
      use: ({ id }) => {
        const use = uses.get(id)
        if (!use) return t('library.unused')
        const day = dayText(use.last, t.language, 'short').replaceAll(' ', '\u00a0')
        return [
          t('results.sessions', { n: use.sessions }),
          t('count.shots', { n: use.shots }),
          t('library.lastUsed', { date: day }),
        ].join(' · ')
      },
    }
  }, [list, file, idsOf, t])
}

/** `list` in the order of the federations for this user. */
function useNearFirst<T extends Listed & { federation: string }>(list: ListKind<T> | undefined) {
  const { compare, nearOf } = useFederationPlaces()
  return useMemo(
    () =>
      list && {
        ...list,
        records: list.records.toSorted((a, b) => compare(a.federation, b.federation)),
        nearOf: (r: T) => nearOf(r.federation),
      },
    [list, compare, nearOf],
  )
}

const cartridgeOf = (g: Group) => [g.cartridgeId]
const weaponOf = (g: Group) => [g.weaponId]
const ammunitionIdOf = (g: Group) => [g.ammunitionId]

function Cartridges(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const list = useMemo(() => cartridges && cartridgeList(cartridges, display, t), [cartridges, display, t])
  return <List of="cartridges" list={useYours(list, cartridgeOf, useBook().file)} />
}

function Faces(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const catalogue = useCatalogue()
  const list = useMemo(() => catalogue && faceList(catalogue, display, t), [catalogue, display, t])
  const { file } = useBook()
  // an edit gives an own face another id, and its groups keep the one before
  const faceOf = useCallback((g: Group) => [g.faceId && currentFaceId(file, g.faceId)], [file])
  return <List of="faces" list={useYours(useNearFirst(list), faceOf, file)} />
}

/** The words of a button that adds one of the user's own: on a phone short, as the tab says what. */
function AddWords({ children }: { children: string }): ReactElement {
  const t = useText()
  return (
    <>
      <Box component="span" hiddenFrom="sm">
        {t('library.add')}
      </Box>
      <Box component="span" visibleFrom="sm">
        {children}
      </Box>
    </>
  )
}

function AddFace(): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <Button className="words-wrap" variant="default" onClick={() => setAdding(true)}>
        <AddWords>{t('face.add')}</AddWords>
      </Button>
      <FromLink />
      <OwnFaceSheet
        opened={adding}
        onClose={() => setAdding(false)}
        onSaved={({ id }) => void navigate({ to: '/library/faces/$faceId', params: { faceId: id } })}
      />
    </>
  )
}

function AddWeapon(): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <Button className="words-wrap" variant="default" onClick={() => setAdding(true)}>
        {t('weapon.add')}
      </Button>
      <OwnWeaponSheet
        opened={adding}
        onClose={() => setAdding(false)}
        onSaved={({ id }) => void navigate({ to: '/library/weapons/$weaponId', params: { weaponId: id } })}
      />
    </>
  )
}

function AddAmmunition(): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <Button className="words-wrap" variant="default" onClick={() => setAdding(true)}>
        {t('ammunition.add')}
      </Button>
      <OwnAmmunitionSheet
        opened={adding}
        onClose={() => setAdding(false)}
        onSaved={({ id }) => void navigate({ to: '/library/ammunition/$ammunitionId', params: { ammunitionId: id } })}
      />
    </>
  )
}

function AddDiscipline(): ReactElement {
  const t = useText()
  return (
    <>
      <ButtonLink className="words-wrap" variant="default" to="/library/design">
        <AddWords>{t('discipline.add')}</AddWords>
      </ButtonLink>
      <FromLink />
    </>
  )
}

/** What adds one of the user's own, for the kinds that can have some. */
const adds: Partial<Record<LibraryKind, () => ReactElement>> = {
  faces: AddFace,
  weapons: AddWeapon,
  ammunition: AddAmmunition,
  disciplines: AddDiscipline,
}

const inOrder = (a: ProductChoice, b: ProductChoice) => (a.common ?? 3) - (b.common ?? 3)

/** The user's own weapons or ammunition, with what they have shot of the list of the app, and then that list, the common ones first. */
function OwnAndListed(props: {
  of: 'weapons' | 'ammunition'
  /** Not in `list` again. */
  mine: readonly ProductChoice[]
  idsOf: (group: Group) => readonly (string | undefined)[]
  file: ShotbookFile
  list: { choices: readonly ProductChoice[]; note: string | undefined }
}): ReactElement {
  const { of, mine, idsOf, file, list } = props
  const { choices, note } = list
  const t = useText()
  const book = useBook()
  const cartridges = useCartridges()
  const label = t(`library.${of}`)
  const all = useMemo((): ListKind<ProductChoice> => {
    const nameOf = (id: string) => findById(cartridges ?? [], id)?.name ?? id
    return {
      label,
      // with a filter on, those of the user stand by name
      records: [...mine.toSorted(byName(t.language)), ...choices.toSorted(inOrder)],
      facets: [
        {
          key: 'cartridge',
          label: t('setup.cartridge'),
          values: (r) => r.cartridgeIds,
          text: nameOf,
          order: (a, b) => compareCartridgeNames(nameOf(a), nameOf(b)),
        },
      ],
      sorts: [
        { value: 'name', text: t('library.sort.name'), compare: (a, b) => a.name.localeCompare(b.name, t.language) },
      ],
      facts: (r) => r.detail ?? '',
    }
  }, [mine, choices, cartridges, label, t])
  const kind = useYours(all, idsOf, file) ?? all
  const yours = (kind.yours ?? []).flatMap((id) => findById(mine, id) ?? [])
  return (
    <>
      {note === undefined ? (
        <List of={of} list={kind} />
      ) : (
        <>
          {yours.length > 0 && (
            <Title order={2} size="h4" mb={4}>
              {t('library.yours')}
            </Title>
          )}
          <RecordRows
            label={t('library.yours')}
            rows={yours.map((r) => ({ id: r.id, name: recordLink(of, r), facts: r.detail, use: kind.use?.(r) }))}
          />
          <Text mt="sm">{note}</Text>
        </>
      )}
      <UndoNotice undo={book} />
    </>
  )
}

function Weapons(): ReactElement {
  const { file } = useBook()
  const cartridges = useCartridges()
  const own = useMemo(
    () =>
      ownWeapons(file).map(
        ({ id, name, cartridgeId }): ProductChoice => ({
          id,
          name,
          own: true,
          detail: cartridgeId && (findById(cartridges ?? [], cartridgeId)?.name ?? cartridgeId),
          cartridgeIds: cartridgeId === undefined ? [] : [cartridgeId],
        }),
      ),
    [file, cartridges],
  )
  return <OwnAndListed of="weapons" mine={own} idsOf={weaponOf} file={file} list={useGunList(true)} />
}

function Ammunition(): ReactElement {
  const book = useBook()
  const textOf = useAmmunitionText()
  const { choices, note } = useAmmunitionList(undefined, undefined, true)
  const file = useMemo(() => withOneId(book.file, choices), [book.file, choices])
  const rows = useMemo(() => {
    const rowOf = (a: OwnAmmunition): ProductChoice => {
      const line = textOf(a)
      return {
        id: a.id,
        name: a.name,
        aliases: [`${a.name} ${line}`],
        detail: line,
        cartridgeIds: a.cartridgeId === undefined ? [] : [a.cartridgeId],
      }
    }
    // by the copy in the file: the list may not have loaded, or no longer have it
    const shot = [...usesOf(file.sessions, ammunitionIdOf).keys()]
      .filter(isListedId)
      .flatMap((id) => ammunitionOf(file, { ammunitionId: id }) ?? [])
    const inList = new Map(shot.map((a) => [a.id, findListed(choices, a.id)]))
    const listed = new Set(inList.values())
    return {
      mine: [
        ...ownAmmunition(file).map((a) => ({ ...rowOf(a), own: true as const })),
        ...shot.map((a) => {
          const row = rowOf(a)
          const same = inList.get(a.id)
          // found by all the names it has in the list
          return { ...same, ...row, aliases: [...(row.aliases ?? []), ...(same?.aliases ?? [])] }
        }),
      ],
      choices: choices.filter((c) => !listed.has(c)),
    }
  }, [file, choices, textOf])
  return (
    <OwnAndListed
      of="ammunition"
      mine={rows.mine}
      idsOf={ammunitionIdOf}
      file={file}
      list={{ choices: rows.choices, note }}
    />
  )
}

function Disciplines(): ReactElement {
  const t = useText()
  const catalogue = useCatalogue()
  const asked = Route.useSearch()['cartridge']
  const cartridges = useCartridges(asked !== undefined)
  const rules = useCartridgeRules(asked !== undefined)
  const shotWith = useMemo(() => {
    const cartridge = asked !== undefined && cartridges && findById(cartridges, String(asked))
    return cartridge && rules && catalogue
      ? { cartridge, fits: disciplinesFor(cartridge, { ...catalogue, cartridges, rules }) }
      : undefined
  }, [catalogue, cartridges, rules, asked])
  const loaded = asked === undefined || (cartridges && rules)
  const list = useMemo(
    () => (catalogue && loaded ? disciplineList(catalogue, t, shotWith) : undefined),
    [catalogue, loaded, shotWith, t],
  )
  const book = useBook()
  return (
    <>
      <List of="disciplines" list={useYours(useNearFirst(list), useDisciplinesOf(), book.file)} />
      <UndoNotice undo={book} />
    </>
  )
}

function Federations(): ReactElement {
  const t = useText()
  const catalogue = useCatalogue()
  const list = useMemo(() => catalogue && federationList(catalogue, t), [catalogue, t])
  const federationOf = useMemo(
    () => new Map([...(catalogue?.disciplines ?? []), ...(catalogue?.faces ?? [])].map((r) => [r.id, r.federation])),
    [catalogue],
  )
  const shot = useCallback(
    (g: Group) => [g.disciplineId, g.faceId].map((id) => id && federationOf.get(id)),
    [federationOf],
  )
  return <List of="federations" list={useYours(list, shot, useBook().file)} />
}

const lists = {
  cartridges: Cartridges,
  faces: Faces,
  weapons: Weapons,
  ammunition: Ammunition,
  disciplines: Disciplines,
  federations: Federations,
}

function Library(): ReactElement {
  const t = useText()
  const address = Route.useSearch()
  useEffect(() => keepList(address), [address])
  const kind = kindOf(address)
  const navigate = Route.useNavigate()
  const Shown = lists[kind]
  const Add = adds[kind]
  return (
    <>
      <PageHead title={t('nav.library')} actions={Add && <Add />} />
      <Tabs
        className="library-tabs"
        value={kind}
        onChange={(next) => {
          // a tap on the chosen one keeps its filters
          if (next !== kind) void navigate({ search: addressOf(kindOf({ kind: next ?? '' })), resetScroll: false })
        }}
        keepMounted={false}
      >
        <Tabs.List mb="sm">
          {kinds.map((k) => (
            <Tabs.Tab key={k} value={k}>
              {t(`library.${k}`)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value={kind}>
          <Shown />
        </Tabs.Panel>
      </Tabs>
    </>
  )
}
