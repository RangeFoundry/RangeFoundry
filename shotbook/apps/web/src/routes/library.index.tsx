import { Box, Button, Tabs, Text } from '@mantine/core'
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
  type Group,
  isListedId,
  newestFirst,
  type OwnAmmunition,
  ownAmmunition,
  ownWeapons,
  type ShotbookFile,
  shotsFired,
} from '@rangefoundry/session-model'
import { addEnglish, enDiscipline } from '@rangefoundry/shotbook-texts'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useCallback, useEffect, useMemo, useState } from 'react'
import { useAmmunitionText } from '../ammunition-text.ts'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { useCartridgeRules, useCartridges, useCatalogue, useFederationPlaces } from '../catalog.ts'
import { FromLink } from '../FromLink.tsx'
import { addressOf, keepList, kindOf, kinds, type LibraryKind, stateOf } from '../library-address.ts'
import { recordLink } from '../library-links.tsx'
import { findListed, type ProductChoice, useAmmunitionList } from '../listed-ammunition.ts'
import { useGunList } from '../listed-guns.ts'
import { OwnAmmunitionSheet } from '../OwnAmmunitionSheet.tsx'
import { OwnFaceSheet } from '../OwnFaceSheet.tsx'
import { OwnWeaponSheet } from '../OwnWeaponSheet.tsx'
import { readAddress } from '../read-address.ts'
import { useSettings } from '../settings.tsx'
import { UndoNotice } from '../UndoNotice.tsx'
import { ButtonLink, PageHead, PrintButton } from '../ui.tsx'
import { shotsWith } from '../weapon-use.ts'

addEnglish(enDiscipline)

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

/** The groups with shots, newest first. */
const shotGroups = (file: ShotbookFile): Group[] =>
  newestFirst(file).flatMap((s) => s.groups.filter((g) => shotsFired(g) > 0))

/** `list` with what `shot` names of each group with shots, newest first, as the user's, after those of their own. */
function useYours<T extends Listed & { federation?: string }>(
  list: ListKind<T> | undefined,
  shot: (group: Group) => readonly (string | undefined)[],
) {
  const { file } = useBook()
  return useMemo(() => {
    const own = list?.records.filter((r) => r.federation === ownFederation).map((r) => r.id) ?? []
    const yours = new Set([
      ...own,
      ...shotGroups(file)
        .flatMap(shot)
        .filter((id) => id !== undefined),
    ])
    return list && { ...list, yours: [...yours] }
  }, [list, file, shot])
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
const faceOf = (g: Group) => [g.faceId]
const disciplineOf = (g: Group) => [g.disciplineId]

function Cartridges(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const list = useMemo(() => cartridges && cartridgeList(cartridges, display, t), [cartridges, display, t])
  return <List of="cartridges" list={useYours(list, cartridgeOf)} />
}

function Faces(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const catalogue = useCatalogue()
  const list = useMemo(() => catalogue && faceList(catalogue, display, t), [catalogue, display, t])
  return <List of="faces" list={useYours(useNearFirst(list), faceOf)} />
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

const none: readonly ProductChoice[] = []

/** The user's own weapons or ammunition by name, after them what they have `shot` of the list of the app, and then that list, the common ones first. */
function OwnAndListed(props: {
  of: 'weapons' | 'ammunition'
  own: readonly ProductChoice[]
  /** Not in `list` again. */
  shot?: readonly ProductChoice[]
  list: { choices: readonly ProductChoice[]; note: string | undefined }
}): ReactElement {
  const { of, own, shot = none, list } = props
  const { choices, note } = list
  const t = useText()
  const book = useBook()
  const cartridges = useCartridges()
  const label = t(`library.${of}`)
  const kind = useMemo((): ListKind<ProductChoice> => {
    const nameOf = (id: string) => findById(cartridges ?? [], id)?.name ?? id
    const mine = [...own.toSorted((a, b) => a.name.localeCompare(b.name, t.language, { numeric: true })), ...shot]
    return {
      label,
      records: [...mine, ...choices.toSorted(inOrder)],
      yours: mine.map((r) => r.id),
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
  }, [own, shot, choices, cartridges, label, t])
  return (
    <>
      {note === undefined ? (
        <List of={of} list={kind} />
      ) : (
        <>
          <RecordRows
            label={label}
            rows={kind.records.map((r) => ({ id: r.id, name: recordLink(of, r), facts: r.detail }))}
          />
          <Text mt="sm">{note}</Text>
        </>
      )}
      <UndoNotice undo={book} />
    </>
  )
}

function Weapons(): ReactElement {
  const t = useText()
  const { file } = useBook()
  const cartridges = useCartridges()
  const own = useMemo(
    () =>
      ownWeapons(file).map(({ id, name, cartridgeId }): ProductChoice => {
        const cartridge = cartridgeId && (findById(cartridges ?? [], cartridgeId)?.name ?? cartridgeId)
        const shots = t('count.shots', { n: shotsWith(file.sessions, id) })
        return {
          id,
          name,
          own: true,
          detail: [cartridge, shots].filter(Boolean).join(' · '),
          cartridgeIds: cartridgeId === undefined ? [] : [cartridgeId],
        }
      }),
    [file, cartridges, t],
  )
  return <OwnAndListed of="weapons" own={own} list={useGunList(true)} />
}

function Ammunition(): ReactElement {
  const t = useText()
  const { file } = useBook()
  const textOf = useAmmunitionText()
  const { choices, note } = useAmmunitionList(undefined, undefined, true)
  const rows = useMemo(() => {
    const rowOf = (a: OwnAmmunition): ProductChoice => {
      const shots = t('count.shots', { n: shotsWith(file.sessions, a.id, 'ammunitionId') })
      const line = textOf(a)
      return {
        id: a.id,
        name: a.name,
        aliases: [`${a.name} ${line}`],
        detail: [line, shots].filter(Boolean).join(' · '),
        cartridgeIds: a.cartridgeId === undefined ? [] : [a.cartridgeId],
      }
    }
    const ids = new Set(shotGroups(file).flatMap((g) => g.ammunitionId ?? []))
    // by the copy in the file: the list may not have loaded, or no longer have it
    const shot = [...ids].filter(isListedId).flatMap((id) => ammunitionOf(file, { ammunitionId: id }) ?? [])
    const inList = new Map(shot.map((a) => [a.id, findListed(choices, a.id)]))
    const listed = new Set(inList.values())
    return {
      own: ownAmmunition(file).map((a) => ({ ...rowOf(a), own: true as const })),
      shot: shot.map((a) => {
        const row = rowOf(a)
        const same = inList.get(a.id)
        // found by all the names it has in the list
        return { ...same, ...row, aliases: [...(row.aliases ?? []), ...(same?.aliases ?? [])] }
      }),
      choices: choices.filter((c) => !listed.has(c)),
    }
  }, [file, choices, textOf, t])
  return <OwnAndListed of="ammunition" own={rows.own} shot={rows.shot} list={{ choices: rows.choices, note }} />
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
      <List of="disciplines" list={useYours(useNearFirst(list), disciplineOf)} />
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
  return <List of="federations" list={useYours(list, shot)} />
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
