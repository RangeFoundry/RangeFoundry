/** What the photo goes by, in one row under it: the scale and the size of the holes, to change there. */
import { Button, Group, Stack, Text } from '@mantine/core'
import { foundNothing, type PhotoScale } from '@rangefoundry/photo-marks'
import type { Cartridge } from '@rangefoundry/range-catalog'
import { Fold, Sheet, shown, unbroken, useText } from '@rangefoundry/range-ui'
import type { Session, Group as ShotGroup } from '@rangefoundry/session-model'
import { type ReactElement, useEffect, useEffectEvent } from 'react'
import { CartridgePicker } from '../CartridgePicker.tsx'
import { useSettings } from '../settings.tsx'
import { scaleText } from './Faces.tsx'
import { aboutSize, HoleSize, sizeToTell } from './HoleSize.tsx'
import { bulletOf, type PhotoState } from './use-photo.ts'

export interface CheckRowsProps {
  p: PhotoState
  session: Session
  group: ShotGroup
  cartridge: Cartridge | undefined
  onCartridge: (id: string | undefined) => void
  onOtherCartridge: (cartridge: Cartridge) => void
}

/** Offers to name the cartridge of the group while the search goes without one, which takes it longer; nothing is suggested. */
export function FasterSearch(props: CheckRowsProps): ReactElement | null {
  const { p, session, group, onCartridge } = props
  const t = useText()
  // a search again is over before the list is read, and would move what is below
  if (p.busy !== 'searching' || p.scale || group.cartridgeId !== undefined) return null
  return (
    <div>
      <CartridgePicker
        place={{ session, group }}
        value={undefined}
        action={t('photo.fasterSearch')}
        onChange={onCartridge}
      />
    </div>
  )
}

/** In a word or two what the scale comes from; {@link scaleText} says it in full. */
function useSource(scale: PhotoScale | undefined): string {
  const t = useText()
  if (!scale || foundNothing(scale)) return t('photo.scale.missing')
  if (scale.source === 'measured') return t('scale.twoPoints')
  if (scale.face) return t('photo.scale.fromFace')
  return scale.ruler ? t('photo.ruler') : (scale.object ?? '')
}

/** How long what gave the scale is; undefined for a face. */
const useKnown = (scale: PhotoScale | undefined): string | undefined => {
  const { display } = useSettings()
  return scale?.known === undefined || scale.face ? undefined : unbroken(shown('length', display, scale.known))
}

/** What the scale of a sheet with several groups comes from and how long that is, with the way to change it: a wrong one makes all groups wrong. */
export function ScaleLine({ p, onChange }: { p: PhotoState; onChange: () => void }): ReactElement {
  const t = useText()
  const value = [useSource(p.scale), useKnown(p.scale)].filter(Boolean).join(' · ')
  return (
    <Group gap="xs" wrap="nowrap" justify="space-between">
      <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
        <Text component="span" inherit c="dimmed">
          {t('sheet.scale')}
        </Text>{' '}
        <b>{value}</b>
      </Text>
      <Button
        variant="default"
        px="sm"
        flex="none"
        disabled={p.busy !== undefined}
        aria-label={`${t('photo.changeValues')}: ${t('sheet.scale')}`}
        onClick={onChange}
      >
        {t('photo.changeValues')}
      </Button>
    </Group>
  )
}

/** A guess of the scale in words, with how long the object is that it was taken from. */
export function GuessedScale({ p }: { p: PhotoState }): ReactElement {
  const known = useKnown(p.scale)
  return (
    <Text size="sm">
      {scaleText(p.scale, useText())} {known && <b>{known}</b>}
    </Text>
  )
}

/** The size of the holes: of the bullet stated, else as they look. */
function useSize({ p, cartridge }: CheckRowsProps): string | undefined {
  const t = useText()
  const { display } = useSettings()
  if (p.hole !== undefined) {
    const own = p.hole === bulletOf(cartridge) ? ` · ${cartridge?.name}` : ''
    return `${shown('length', display, p.hole)}${own}`
  }
  const looks = sizeToTell(p)
  return looks === undefined ? undefined : aboutSize(t, display, looks, p.scale)
}

/** Whether the search left the scale to the user: it found none, or a guess they have not accepted. */
export const needsScale = ({ scale, busy, isGuess }: PhotoState): boolean =>
  scale ? foundNothing(scale) || isGuess : busy === undefined

/** The scale and the holes in a sheet, which the menu opens; and a row under the photo where no value is right without them: with no scale, or a guess that no line above the button that saves is about, and where the holes speak against the size stated. */
export function ScaleAndHoles(props: CheckRowsProps & { opened: boolean; onClose: () => void }): ReactElement {
  const { p, opened, onClose } = props
  const t = useText()
  const value = [useSource(p.scale), useSize(props)].filter(Boolean).join(' · ')
  const isOpen = needsScale(p) && !p.scale?.face
  const isAgainst = p.hole !== undefined && sizeToTell(p) !== undefined
  // what it changed shows on the photo
  const isBusy = p.busy !== undefined
  const close = useEffectEvent(onClose)
  useEffect(() => {
    if (isBusy) close()
  }, [isBusy])
  const parts = <ScaleParts {...props} onByHand={onClose} />
  return (
    <>
      {(isOpen || isAgainst) && (
        <Fold
          className="scale-and-holes"
          open={isOpen}
          head={
            <>
              <Text component="span" size="sm" c="dimmed">
                {t('photo.scaleAndHoles')}
              </Text>{' '}
              <Text component="span" size="sm" fw={700} lh={1.3} py={4} style={{ overflowWrap: 'anywhere' }}>
                {value}
              </Text>
              <span className="photo-check-flag"> · {t('photo.flag')}</span>
            </>
          }
        >
          {parts}
        </Fold>
      )}
      <Sheet title={t('photo.scaleAndHoles')} opened={opened} onClose={onClose}>
        <Text fw={700} mb="xs">
          {value}
        </Text>
        {parts}
      </Sheet>
    </>
  )
}

/** The words on the scale, and what changes it and the size of the holes. */
function ScaleParts(props: CheckRowsProps & { onByHand: () => void }): ReactElement {
  const { p, session, group, cartridge, onOtherCartridge, onByHand } = props
  const t = useText()
  return (
    <Stack gap="sm">
      {(p.scale || p.busy === undefined) && <Text size="sm">{scaleText(p.scale, t)}</Text>}
      <Group gap="xs">
        {p.isGuess && (
          <Button variant="default" onClick={p.acceptScale}>
            {t('photo.scaleIsRight')}
          </Button>
        )}
        <Button
          variant="default"
          onClick={() => {
            onByHand()
            p.setByHand(true)
          }}
        >
          {t('photo.setScale')}
        </Button>
      </Group>
      <HoleSize p={p} session={session} group={group} cartridge={cartridge} onCartridge={onOtherCartridge} />
    </Stack>
  )
}
