/** The factory ammunition of the app: a group refers to it by its id, and one of the user's own may be copied from it. */
import { findById } from '@rangefoundry/range-catalog'
import { type Choice, type ChoiceSection, useText } from '@rangefoundry/range-ui'
import { isListedId, newestFirst, type OwnAmmunition, type ShotbookFile } from '@rangefoundry/session-model'
import { addEnglish, enWeapon } from '@rangefoundry/shotbook-texts'
import { useCallback, useMemo } from 'react'
import { useAmmunitionLine } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { askedRecordsHook, useCartridges, useCatalogueFailed } from './catalog.ts'
import { type ListedAmmunition, loadListedAmmunition } from './product-lists.ts'

addEnglish(enWeapon)

const useListed = askedRecordsHook(loadListedAmmunition)

/** The ammunition of the list that a file calls `id`, also by an id it had before. */
export const findListed = <T extends Pick<ListedAmmunition, 'id' | 'formerIds'>>(
  records: readonly T[],
  id: string,
): T | undefined => findById(records, id) ?? records.find((a) => a.formerIds?.includes(id))

/** `file` with one id for each ammunition of the list, where some of its sessions name one by an id it had before: `kept`, else the one of the newest session. */
export function withOneId(
  file: ShotbookFile,
  records: readonly Pick<ListedAmmunition, 'id' | 'formerIds'>[],
  kept?: string,
): ShotbookFile {
  const named = newestFirst(file).flatMap((s) => [...s.groups, s].flatMap((x) => x.ammunitionId ?? []))
  const [first, idOf] = [new Map<string, string>(), new Map<string, string>()]
  for (const id of new Set([...(kept === undefined ? [] : [kept]), ...named].filter(isListedId))) {
    const now = findListed(records, id)?.id ?? id
    const one = first.get(now) ?? id
    first.set(now, one)
    if (one !== id) idOf.set(id, one)
  }
  if (idOf.size === 0) return file
  const renamed = <T extends { ammunitionId?: string }>(x: T): T => {
    const ammunitionId = idOf.get(x.ammunitionId ?? '')
    return ammunitionId === undefined ? x : { ...x, ammunitionId }
  }
  return { ...file, sessions: file.sessions.map((s) => ({ ...renamed(s), groups: s.groups.map(renamed) })) }
}

/** Gives the id that the list has now for an ammunition of it, also for one it had before; any other id as it is. The list loads only where a session names one of it. */
export function useIdNow(): (id: string) => string {
  const { file } = useBook()
  const isNamed = useMemo(
    () => file.sessions.some((s) => s.groups.some((g) => isListedId(g.ammunitionId ?? ''))),
    [file],
  )
  const { records } = useListed(isNamed)
  return useCallback((id) => (records && isListedId(id) ? (findListed(records, id)?.id ?? id) : id), [records])
}

/** What the list says now of `id`, where that is one of the list; `isLoading` also when it did not load. */
export function useListedAmmunition(id: string): { listed: ListedAmmunition | undefined; isLoading: boolean } {
  const isOfList = isListedId(id)
  const { records } = useListed(isOfList)
  return { listed: records && isOfList ? findListed(records, id) : undefined, isLoading: isOfList && !records }
}

/** A row of the list, with what the Library filters it by. */
export type ProductChoice = Choice & Pick<ListedAmmunition, 'formerIds'> & { cartridgeIds: readonly string[] }

/** The list as a picker takes it, with what fits `cartridgeId`; it loads once the picker opens, or `atOnce`. A form gives its `kind`: for pellets the list has only those. */
export function useAmmunitionList(
  cartridgeId: string | undefined,
  kind?: OwnAmmunition['kind'],
  atOnce = false,
): {
  choices: readonly ProductChoice[]
  /** Those of the cartridge. */
  fits: ChoiceSection
  /** Why the list is not there. */
  note: string | undefined
  onOpen: () => void
  find: (id: string | undefined) => ListedAmmunition | undefined
} {
  const t = useText()
  const { records, ask } = useListed(atOnce)
  const listed = useMemo(
    () => (kind === 'pellet' ? records?.filter((a) => a.kind === 'pellet') : records),
    [records, kind],
  )
  const isFailed = useCatalogueFailed(loadListedAmmunition)
  const cartridges = useCartridges()
  const lineOf = useAmmunitionLine()
  const choices = useMemo(
    () =>
      (listed ?? []).map((a): ProductChoice => {
        const cartridge = findById(cartridges ?? [], a.cartridgeId ?? '')
        const detail = lineOf(a)
        const isFit = a.cartridgeId === cartridgeId
        // without a cartridge the common ones come first
        const common = cartridgeId === undefined ? cartridge?.common : isFit && 1
        return {
          id: a.id,
          name: a.name,
          detail,
          ...(kind && { opensForm: true }),
          ...(a.formerIds && { formerIds: a.formerIds }),
          cartridgeIds: a.cartridgeId === undefined ? [] : [a.cartridgeId],
          aliases: [...[a.name, ...a.aliases].map((name) => `${name} ${detail}`), ...(cartridge?.aliases ?? [])],
          ...(common && { common }),
        }
      }),
    [listed, cartridges, cartridgeId, kind, lineOf],
  )
  const fits = useMemo(() => {
    const fitting = (listed ?? []).filter((a) => cartridgeId !== undefined && a.cartridgeId === cartridgeId)
    const what = findById(cartridges ?? [], cartridgeId ?? '')?.name ?? ''
    return { title: t('setup.fits', { what }), ids: fitting.map((a) => a.id) }
  }, [listed, cartridges, cartridgeId, t])
  return {
    choices,
    fits,
    note: listed ? undefined : t(isFailed ? 'list.failed' : 'loading.shown'),
    onOpen: ask,
    find: (id) => findById(listed ?? [], id ?? ''),
  }
}
