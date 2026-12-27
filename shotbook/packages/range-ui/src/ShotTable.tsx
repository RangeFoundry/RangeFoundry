import { ActionIcon, Button, Checkbox, Group, Table, Text, UnstyledButton, VisuallyHidden } from '@mantine/core'
import { formatQuantity, type Quantity } from '@rangefoundry/locale-format'
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Reading, Shot } from '@rangefoundry/session-model'
import { bullOf, type RingScore } from '@rangefoundry/session-stats'
import { type ReactElement, type ReactNode, useState } from 'react'
import { LineIcon } from './EditMode.tsx'
import { bullName, type Display, forPlace, ringTexts } from './format.ts'
import { ShotCut, type TargetPhoto } from './TargetView.tsx'
import { useText } from './text.ts'

const head = (label: string, q: Quantity, d: Display) => `${label} (${d.units[q].symbol})`

interface EntriesProps<T> {
  label: string
  /** Names the button of a row. */
  editKey: 'velocity.edit'
  heads: readonly string[]
  entries: readonly T[]
  cells: (entry: T, index: number) => readonly ReactNode[]
  onEdit: (index: number) => void
}

/** So many entries of a long list show at first, the last ones. */
const atFirst = 5
/** From so many on a list is long: a button that brings only a few more is no help. */
const long = 9

/** A numbered row per entry, its flags in words under the number; the whole row, or its button, opens the entry. A long table starts with its last rows. */
function Entries<T extends Reading>(props: EntriesProps<T>): ReactElement {
  const { label, editKey, heads, entries, cells, onEdit } = props
  const t = useText()
  const [all, setAll] = useState(false)
  const isLong = entries.length >= long
  const from = isLong && !all ? entries.length - atFirst : 0
  return (
    <>
      <Table.ScrollContainer pos="relative" type="native" minWidth={0} tabIndex={0} role="region" aria-label={label}>
        <Table verticalSpacing={4} horizontalSpacing={4} style={{ fontVariantNumeric: 'tabular-nums' }}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th scope="col">#</Table.Th>
              {heads.map((h) => (
                <Table.Th key={h} scope="col">
                  {h}
                </Table.Th>
              ))}
              <Table.Th scope="col">
                <VisuallyHidden>{t('edit')}</VisuallyHidden>
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {entries
              .slice(from)
              .map((e, j) => [e, from + j] as const)
              .map(([e, i]) => (
                <Table.Tr key={i} onClick={() => onEdit(i)} style={{ cursor: 'pointer' }}>
                  <Table.Td>
                    {i + 1}
                    {e.coldBore && <Text size="xs">{t('shots.coldBore')}</Text>}
                    {e.excluded && <Text size="xs">{t('shots.excluded')}</Text>}
                  </Table.Td>
                  {cells(e, i).map((c, j) => (
                    <Table.Td key={heads[j]}>{c}</Table.Td>
                  ))}
                  {/* in view also where the row is wider than the screen */}
                  <Table.Td ta="right" px={0} pos="sticky" right={0} bg="var(--mantine-color-body)">
                    {/* its click reaches the row */}
                    <Button variant="subtle" px={4} aria-label={t(editKey, { n: i + 1 })}>
                      {t('edit')}
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {isLong && (
        <Button variant="default" mt="xs" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('entries.showLess') : t('entries.showAll', { n: entries.length })}
        </Button>
      )}
    </>
  )
}

export interface ShotTableProps {
  shots: readonly Shot[]
  display: Display
  /** On one of several bulls the table names the bull of each shot. */
  face?: TargetFace | undefined
  /** The ring score of each shot, in shot order: a Score column. */
  scores?: readonly RingScore[] | undefined
  /** The discipline counts tenths: without it whole rings come first, and tenths below them. */
  countsTenths?: boolean
  /** The photo of the target: each row shows the part around its shot. */
  photo?: TargetPhoto | undefined
  /** The diameter of a hole that does not say its own, m. */
  hole?: number | undefined
  /** The shot at `index` was picked, to correct it. */
  onEdit: (index: number) => void
  onDelete: (index: number) => void
  /** Whether the shot at `index` is a flyer, which does not count. */
  onFlyer: (index: number, flyer: boolean) => void
  /** The shot that is lit up on the target. */
  selected?: number | undefined
  /** A row was tapped. */
  onSelect: (index: number) => void
  /** One more row, below the shots. */
  last?: ReactNode
}

const icons = {
  edit: 'M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3',
  delete: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
}

interface FlyerProps {
  index: number
  shot: Shot
  onFlyer: (flyer: boolean) => void
}

const Flyer = ({ index, shot, onFlyer }: FlyerProps): ReactElement => {
  const t = useText()
  return (
    <Checkbox
      className="shot-flyer"
      aria-label={t('shot.flyer', { n: index + 1 })}
      checked={shot.excluded === true}
      onChange={(e) => onFlyer(e.currentTarget.checked)}
    />
  )
}

/** The score of a shot, the tenths small under it where whole rings count. */
function ScoreCell(props: Pick<ShotTableProps, 'countsTenths' | 'display'> & { score: RingScore | undefined }) {
  const { score, countsTenths = false, display } = props
  const t = useText()
  const rings = score && ringTexts(score, countsTenths, display)
  return (
    <Table.Td fw={700}>
      {rings?.counted ?? '–'}
      {rings?.tenths && (
        <Text size="xs" c="dimmed">
          {rings.tenths}
          <VisuallyHidden>{` ${t('score.inTenths')}`}</VisuallyHidden>
        </Text>
      )}
    </Table.Td>
  )
}

/** The words under the head of the scores where tenths stand under them; hidden from a screen reader, which would call the whole rings tenths too. */
function InTenths({ scores = [], countsTenths = false }: Pick<ShotTableProps, 'scores' | 'countsTenths'>) {
  const t = useText()
  if (countsTenths || scores.every((r) => r.decimal === undefined)) return null
  return (
    <Text size="xs" c="dimmed" aria-hidden>
      {t('score.inTenths')}
    </Text>
  )
}

/** The diameter of a hole nobody said, m, about as the marks have it on a photo to check. */
const usualHole = 5.3e-3

function ShotRow(props: ShotTableProps & { shot: Shot; index: number; isSelected: boolean }): ReactElement {
  const { shot: s, index: i, isSelected, display: d, face, scores, photo, hole = usualHole } = props
  const { onEdit, onDelete, onFlyer, onSelect } = props
  const t = useText()
  const { units } = forPlace(d, s)
  const length = (si: number) => formatQuantity('length', units, si, d.language)
  const bull = face && bullOf(face, s)
  const words = [
    bull && bullName(bull, t),
    bull?.sighter && t('shots.sighter'),
    s.coldBore && t('shots.coldBore'),
    s.excluded && t('shots.excluded'),
  ].filter((w) => typeof w === 'string')
  const name = (
    <>
      <b>{i + 1}</b>
      {words.map((w) => (
        <Text key={w} size="xs">
          {w}
        </Text>
      ))}
    </>
  )
  return (
    <Table.Tr
      data-selected={isSelected || undefined}
      onClick={() => onSelect(i)}
      style={{ cursor: 'pointer', color: s.excluded ? 'var(--mantine-color-dimmed)' : undefined }}
    >
      {/* px: the style props would grow with the text */}
      <Table.Td pos="relative" style={{ minWidth: 36, paddingRight: 8 }}>
        {photo ? (
          <Group gap={4} wrap="nowrap" justify="space-between">
            <div>{name}</div>
            <ShotCut key={photo.src} photo={photo} shot={s} hole={hole} />
          </Group>
        ) : (
          name
        )}
        {/* over the whole cell; its click reaches the row */}
        <UnstyledButton pos="absolute" inset={0} aria-label={t('shot.show', { n: i + 1 })} aria-pressed={isSelected} />
      </Table.Td>
      {scores && <ScoreCell {...props} score={scores[i]} />}
      <Table.Td style={{ paddingRight: 8 }}>{length(s.x)}</Table.Td>
      <Table.Td>{length(s.y)}</Table.Td>
      <Table.Td
        style={{ minWidth: 44 }}
        // beside the box too, which is small for a finger
        onClick={(e) => {
          e.stopPropagation()
          if (!(e.target instanceof HTMLInputElement)) onFlyer(i, s.excluded !== true)
        }}
      >
        <Flyer index={i} shot={s} onFlyer={(flyer) => onFlyer(i, flyer)} />
      </Table.Td>
      <Table.Td ta="right" px={0} onClick={(e) => e.stopPropagation()}>
        <Group gap={0} wrap="nowrap" justify="flex-end">
          <ActionIcon variant="subtle" aria-label={t('shot.edit', { n: i + 1 })} onClick={() => onEdit(i)}>
            <LineIcon path={icons.edit} size={20} />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="gray"
            className="shot-delete"
            aria-label={t('shot.delete', { n: i + 1 })}
            onClick={() => onDelete(i)}
          >
            <LineIcon path={icons.delete} size={20} />
          </ActionIcon>
        </Group>
      </Table.Td>
    </Table.Tr>
  )
}

/** Shots of a group in a table: number, score and position, whether it is a flyer, and to edit or delete it; the bull, a sighting shot, cold bore and excluded in words. A tap on a row lights the shot up on the target. */
export function ShotTable(props: ShotTableProps): ReactElement {
  const { shots, display: d, scores, selected } = props
  const t = useText()
  const [all, setAll] = useState(false)
  const last = !all && shots.length >= long ? shots.length - atFirst : 0
  // the shot picked out on the target is in the list too
  const isOpened = selected !== undefined && selected < last
  const from = isOpened ? 0 : last
  const heads = [
    '#',
    ...(scores ? [t('shots.score')] : []),
    head('X', 'length', d),
    head('Y', 'length', d),
    t('shots.flyer'),
  ]
  return (
    <>
      <Table.ScrollContainer
        pos="relative"
        type="native"
        minWidth={0}
        tabIndex={0}
        role="region"
        aria-label={t('shots.title')}
        className="shot-table"
      >
        <Table verticalSpacing={0} horizontalSpacing={2} style={{ fontVariantNumeric: 'tabular-nums' }}>
          <Table.Thead>
            <Table.Tr>
              {heads.map((h) => (
                <Table.Th key={h} scope="col" py={4}>
                  {h}
                  {h === t('shots.score') && <InTenths {...props} />}
                </Table.Th>
              ))}
              <Table.Th scope="col">
                <VisuallyHidden>{t('edit')}</VisuallyHidden>
              </Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {shots
              .slice(from)
              .map((s, j) => [s, from + j] as const)
              .map(([s, i]) => (
                <ShotRow key={i} {...props} shot={s} index={i} isSelected={selected === i} />
              ))}
            {props.last && (
              <Table.Tr>
                <Table.Td colSpan={heads.length + 1} py={4}>
                  {props.last}
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {!isOpened && shots.length >= long && (
        <Button variant="default" mt="xs" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('entries.showLess') : t('entries.showAll', { n: shots.length })}
        </Button>
      )}
    </>
  )
}

export interface VelocityTableProps {
  velocities: readonly Reading[]
  display: Display
  /** The velocity at `index` was picked, to correct or delete it. */
  onEdit: (index: number) => void
}

/** The velocities of a group, with cold bore and excluded in words. */
export function VelocityTable({ velocities, display: d, onEdit }: VelocityTableProps): ReactElement {
  const t = useText()
  return (
    <Entries
      label={t('velocities.title')}
      editKey="velocity.edit"
      heads={[head(t('stat.velocity'), 'velocity', d)]}
      entries={velocities}
      cells={(r) => [formatQuantity('velocity', d.units, r.velocity, d.language)]}
      onEdit={onEdit}
    />
  )
}
