import { Button, Group, Tabs, Text } from '@mantine/core'
import { disciplinesFor, findById } from '@rangefoundry/range-catalog'
import {
  cartridgeList,
  disciplineList,
  faceList,
  federationList,
  foundRows,
  type Listed,
  type ListKind,
  type ListState,
  type RecordKind,
  RecordList,
  RecordRows,
  useText,
} from '@rangefoundry/range-ui'
import { ownWeapons } from '@rangefoundry/session-model'
import { addEnglish, enDiscipline } from '@rangefoundry/shotbook-texts'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useEffect, useMemo, useState } from 'react'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { useCartridgeRules, useCartridges, useCatalogue, useFederationPlaces } from '../catalog.ts'
import { FromLink } from '../FromLink.tsx'
import { addressOf, keepList, kindOf, kinds, stateOf } from '../library-address.ts'
import { recordLink } from '../library-links.tsx'
import { OwnFaceSheet } from '../OwnFaceSheet.tsx'
import { OwnWeaponSheet } from '../OwnWeaponSheet.tsx'
import { readAddress } from '../read-address.ts'
import { useSettings } from '../settings.tsx'
import { UndoNotice } from '../UndoNotice.tsx'
import { AnchorLink, ButtonLink, PageHead, PrintButton } from '../ui.tsx'
import { shotsWith } from '../weapon-use.ts'

addEnglish(enDiscipline)

export const Route = createFileRoute('/library/')({ component: Library, validateSearch: readAddress })

/** The list of one kind, once its records are loaded, in the state its address holds. */
function List<T extends Listed>({ of, list }: { of: RecordKind; list: ListKind<T> | undefined }): ReactElement {
  const t = useText()
  const address = Route.useSearch()
  const navigate = Route.useNavigate()
  const state = useMemo(() => stateOf(address), [address])
  useEffect(() => keepList(address), [address])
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

/** `list` with equal matches of a search in the order of the federations for this user. */
function useSearched<T extends Listed & { federation: string }>(list: ListKind<T> | undefined) {
  const { compare, nearOf } = useFederationPlaces()
  return useMemo(
    () =>
      list && {
        ...list,
        searched: list.records.toSorted((a, b) => compare(a.federation, b.federation)),
        nearOf: (r: T) => nearOf(r.federation),
      },
    [list, compare, nearOf],
  )
}

function Cartridges(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const list = useMemo(() => cartridges && cartridgeList(cartridges, display, t), [cartridges, display, t])
  return <List of="cartridges" list={list} />
}

function Faces(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const catalogue = useCatalogue()
  const list = useMemo(() => catalogue && faceList(catalogue, display, t), [catalogue, display, t])
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <Group gap="xs" mb="md">
        <Button className="words-wrap" variant="default" onClick={() => setAdding(true)}>
          {t('face.add')}
        </Button>
        <FromLink />
      </Group>
      <List of="faces" list={useSearched(list)} />
      <OwnFaceSheet
        opened={adding}
        onClose={() => setAdding(false)}
        onSaved={({ id }) => void navigate({ to: '/library/faces/$faceId', params: { faceId: id } })}
      />
    </>
  )
}

/** The user's own weapons by name: a few, so without filters. */
function Weapons(): ReactElement {
  const t = useText()
  const book = useBook()
  const cartridges = useCartridges()
  const address = Route.useSearch()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  useEffect(() => keepList(address), [address])
  const { file } = book
  const weapons = ownWeapons(file).toSorted((a, b) => a.name.localeCompare(b.name, t.language, { numeric: true }))
  return (
    <>
      <Button className="words-wrap" variant="default" mb="md" onClick={() => setAdding(true)}>
        {t('weapon.add')}
      </Button>
      {book.ready && weapons.length === 0 && <Text>{t('weapon.none')}</Text>}
      <RecordRows
        label={t('library.weapons')}
        rows={weapons.map(({ id, name, cartridgeId = '' }) => ({
          id,
          name: (
            <AnchorLink to="/library/weapons/$weaponId" params={{ weaponId: id }}>
              {name}
            </AnchorLink>
          ),
          facts: [
            findById(cartridges ?? [], cartridgeId)?.name ?? cartridgeId,
            t('count.shots', { n: shotsWith(file.sessions, id) }),
          ]
            .filter(Boolean)
            .join(' · '),
        }))}
      />
      <OwnWeaponSheet
        opened={adding}
        onClose={() => setAdding(false)}
        onSaved={({ id }) => void navigate({ to: '/library/weapons/$weaponId', params: { weaponId: id } })}
      />
      <UndoNotice undo={book} />
    </>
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
      <Group gap="xs" mb="md">
        <ButtonLink className="words-wrap" variant="default" to="/library/design">
          {t('discipline.add')}
        </ButtonLink>
        <FromLink />
      </Group>
      <List of="disciplines" list={useSearched(list)} />
      <UndoNotice undo={book} />
    </>
  )
}

function Federations(): ReactElement {
  const t = useText()
  const catalogue = useCatalogue()
  const list = useMemo(() => catalogue && federationList(catalogue, t), [catalogue, t])
  return <List of="federations" list={list} />
}

const lists = {
  cartridges: Cartridges,
  faces: Faces,
  weapons: Weapons,
  disciplines: Disciplines,
  federations: Federations,
}

function Library(): ReactElement {
  const t = useText()
  const kind = kindOf(Route.useSearch())
  const navigate = Route.useNavigate()
  const Shown = lists[kind]
  return (
    <>
      <PageHead title={t('nav.library')} />
      <Text c="dimmed" size="sm" mb="md">
        {t('library.intro')}
      </Text>
      <Tabs
        value={kind}
        onChange={(next) => void navigate({ search: addressOf(kindOf({ kind: next ?? '' })), resetScroll: false })}
        keepMounted={false}
      >
        <Tabs.List mb="md">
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
