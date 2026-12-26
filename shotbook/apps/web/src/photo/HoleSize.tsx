/** The bullet that made the holes: from the group's cartridge, typed, or as the holes on the photo look. */
import { Alert, Box, Button, Group, NumberInput, Paper, Stack, Text } from '@mantine/core'
import { foundNothing, isGuess } from '@rangefoundry/photo-marks'
import type { Cartridge } from '@rangefoundry/range-catalog'
import { type ChoiceSection, type Display, shown, shownTo, useText } from '@rangefoundry/range-ui'
import { recent, type Session, type Group as ShotGroup } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { isAnother } from '@rangefoundry/target-recognition'
import { type ReactElement, useState } from 'react'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { useFits } from '../fits.ts'
import { CartridgePicker } from '../SetupBar.tsx'
import { useSettings } from '../settings.tsx'
import { UnitField } from '../ui.tsx'
import { bulletOf, cartridgesOf, holeSizes, isHoleSize, likelyCartridges, type PhotoState } from './use-photo.ts'

/** The common bullet the holes clearly speak for, m. */
const sizeFound = ({ found, scale }: PhotoState): number | undefined =>
  found?.sizeClear && scale && !foundNothing(scale) ? found.holeSize : undefined

/** `size` as far as it is known: a common bullet stands for all of about its size, so to a whole number of mm, below 6 mm to a half. */
const roughly = (size: number): number => Math.round(size * (size < 0.006 ? 2000 : 1000)) / (size < 0.006 ? 2000 : 1000)

/** The size that the holes clearly speak for, m, on a scale that is no guess, as the size would be one too. */
export const sureSize = (p: PhotoState): number | undefined => (p.scale && !isGuess(p.scale) ? sizeFound(p) : undefined)

/** The size to name: to suggest while none is stated, or against the stated one. */
export function sizeToTell(p: PhotoState): number | undefined {
  if (p.hole === undefined) return sizeFound(p)
  const size = sureSize(p)
  return size !== undefined && isAnother(size, p.hole) ? size : undefined
}

/** The size of holes in words, no finer than it is known. */
const sizeText = (display: Display, size: number): string => {
  const inMm = display.units.length.symbol === 'mm'
  return shownTo('length', display, roughly(size), inMm && size >= 0.006 ? 0 : 2 - Number(inMm))
}

/** "About 9 mm", and that this rests on a guessed scale where it does. */
export const aboutSize = (t: Translate, display: Display, size: number, scale: PhotoState['scale']): string =>
  t(scale && isGuess(scale) ? 'photo.size.aboutGuess' : 'photo.size.about', { size: sizeText(display, size) })

/** The cartridges that can have made holes of `size` (m), the likeliest first: those shot before, then those that go with the face, the discipline and the distance. */
function useLikelyCartridges({ p, session, group }: Pick<BulletProps, 'p' | 'session' | 'group'>, size?: number) {
  const { file } = useBook()
  const cartridges = useCartridges() ?? []
  const faceId = group.faceId ?? p.scale?.face?.id
  const fitting = useFits('cartridgeId', { session, group: { ...group, ...(faceId !== undefined && { faceId }) } })
  if (size === undefined) return []
  const before = recent(file, (s) => [...s.groups.map((g) => g.cartridgeId).toReversed(), s.cartridgeId])
  return likelyCartridges(cartridges, size, [...before, ...fitting.flatMap((f) => f.ids)])
}

/** Says that the holes on the photo look smaller or larger than stated, and offers the cartridges of about their size. */
function LooksLike(props: {
  p: PhotoState
  session: Session
  group: ShotGroup
  cartridge: Cartridge | undefined
  onPick: (c: Cartridge) => void
}): ReactElement | null {
  const { p, session, group, cartridge, onPick } = props
  const t = useText()
  const { display } = useSettings()
  const cartridges = useCartridges() ?? []
  const found = sizeToTell(p)
  if (found === undefined || p.hole === undefined) return null
  const size = sizeText(display, found)
  const stated = (hole: number) =>
    cartridge && hole === bulletOf(cartridge) ? cartridge.name : shown('length', display, hole)
  return (
    <Alert color="blue" variant="outline" p="xs" mb="xs">
      <Text size="sm" mb={4}>
        {t(found < p.hole ? 'photo.size.smaller' : 'photo.size.larger', { size, stated: stated(p.hole) })}
      </Text>
      <CartridgePicker
        place={{ session, group }}
        // none marked: the one the group has is what the photo speaks against
        value={undefined}
        top={{ title: aboutSize(t, display, found, p.scale), ids: cartridgesOf(cartridges, found) }}
        action={t(cartridge ? 'photo.size.another' : 'photo.size.choose')}
        onChange={(id) => {
          const picked = cartridges.find((c) => c.id === id)
          if (picked) onPick(picked)
        }}
      />
    </Alert>
  )
}

/** What the size of the holes rests on. */
function SizeNote({ p, brief }: { p: PhotoState; brief: boolean | undefined }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const suggested = p.hole === undefined ? sizeToTell(p) : undefined
  let text = ''
  if (suggested !== undefined) text = t('photo.size.looks', { size: sizeText(display, suggested) })
  else if (!brief && p.found && p.hole === undefined) text = t('photo.size.unclear')
  return (
    <Text size="sm" c="dimmed" mt={4}>
      {text}
      {suggested !== undefined && p.scale && isGuess(p.scale) && (
        <Text component="span" display="block" inherit>
          {t('photo.size.guess')}
        </Text>
      )}
    </Text>
  )
}

/** The size of the holes, from the group's cartridge or typed, the number of shots, and a new search with both. */
export function HoleSize(props: {
  p: PhotoState
  session: Session
  group: ShotGroup
  cartridge: Cartridge | undefined
  /** Without a hole found, what is asked says why. */
  brief?: boolean
  onCartridge: (cartridge: Cartridge) => void
}): ReactElement {
  const { p, session, group, cartridge, onCartridge } = props
  const t = useText()
  /** Counts the cartridges picked here: the field then starts anew. */
  const [picked, setPicked] = useState(0)
  const { display } = useSettings()
  const [least, most] = holeSizes
  const odd = p.hole !== undefined && !isHoleSize(p.hole)
  const suggested = p.hole === undefined ? sizeToTell(p) : undefined
  return (
    <Box>
      <Box aria-live="polite">
        <LooksLike
          p={p}
          session={session}
          group={group}
          cartridge={cartridge}
          onPick={(c) => {
            // a size typed for it before would hide its own
            p.setHole(undefined, c.id)
            setPicked(picked + 1)
            onCartridge(c)
          }}
        />
      </Box>
      <Group gap="xs" align="flex-start">
        <Box flex={1} miw="min(8.75rem, 100%)">
          <UnitField
            key={`${cartridge?.id} ${picked}`}
            label={t('photo.diameter')}
            quantity="length"
            positive
            value={p.hole}
            suggestion={suggested && roughly(suggested)}
            wrong={
              odd
                ? t('photo.sizeRange', { least: shown('length', display, least), most: shown('length', display, most) })
                : undefined
            }
            onChange={p.setHole}
          />
        </Box>
        <NumberInput
          flex={1}
          miw="min(8.75rem, 100%)"
          label={t('photo.shots')}
          allowDecimal={false}
          allowNegative={false}
          hideControls
          inputMode="numeric"
          value={p.shots ?? ''}
          onChange={(n) => p.setShots(Number(n) || undefined)}
        />
      </Group>
      <SizeNote p={p} brief={props.brief} />
      <Button variant="default" mt="xs" disabled={p.busy !== undefined || odd} onClick={() => void p.search()}>
        {t('photo.searchAgain')}
      </Button>
    </Box>
  )
}

/** Whether the search found no hole at all, and the user has marked none. */
export const foundNone = ({ found, marking, scale }: PhotoState): boolean =>
  scale !== undefined &&
  !foundNothing(scale) &&
  found?.marks.length === 0 &&
  marking.marks.length === 0 &&
  marking.beside.length === 0

/** The group's cartridge and what the search for the holes needs to know. */
interface BulletProps {
  p: PhotoState
  session: Session
  group: ShotGroup
  cartridge: Cartridge | undefined
  onCartridge: (id: string | undefined) => void
  onOtherCartridge: (cartridge: Cartridge) => void
}

/** The list of the cartridges that can have made the holes, to stand first in a picker; undefined while a size is stated or the holes do not tell one. */
export function useSizeList(props: Pick<BulletProps, 'p' | 'session' | 'group'>): ChoiceSection | undefined {
  const t = useText()
  const { display } = useSettings()
  const size = props.p.hole === undefined ? sizeToTell(props.p) : undefined
  const ids = useLikelyCartridges(props, size)
  return size === undefined ? undefined : { title: aboutSize(t, display, size, props.p.scale), ids }
}

/** The group's cartridge, with those of the size of the holes first and none suggested, as they make the same holes; the bullet of one picked here counts, not a size typed before. */
function OwnCartridge(props: BulletProps): ReactElement {
  const { p, session, group } = props
  const top = useSizeList(props)
  return (
    <CartridgePicker
      place={{ session, group }}
      value={group.cartridgeId}
      top={top}
      onChange={(id) => {
        if (id !== undefined) p.setHole(undefined, id)
        props.onCartridge(id)
      }}
    />
  )
}

/** In place of the marks when there are none: asks for the bullet, by which the search goes where it cannot measure the holes. */
export function NoHoles(props: BulletProps): ReactElement {
  const { p, session, group, cartridge } = props
  const t = useText()
  return (
    <Paper withBorder p="sm">
      <Stack gap="xs">
        <Text fw={700} role="status">
          {t('photo.noHoles')}
        </Text>
        <OwnCartridge {...props} />
        <HoleSize
          p={p}
          session={session}
          group={group}
          cartridge={cartridge}
          brief
          onCartridge={props.onOtherCartridge}
        />
        <Text size="sm">{t('photo.orTapHoles')}</Text>
      </Stack>
    </Paper>
  )
}
