/** What the photo goes by, in one row under it: the scale and the size of the holes, to change there. */
import { Button, Group, Stack, Text } from '@mantine/core'
import { foundNothing, type PhotoScale } from '@rangefoundry/photo-marks'
import type { Cartridge } from '@rangefoundry/range-catalog'
import { shown, useText } from '@rangefoundry/range-ui'
import type { Session, Group as ShotGroup } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { Fold } from '../Fold.tsx'
import { CartridgePicker } from '../SetupBar.tsx'
import { useSettings } from '../settings.tsx'
import { scaleText } from './Faces.tsx'
import { aboutSize, HoleSize, sizeToTell } from './HoleSize.tsx'
import { bulletOf, type PhotoState } from './use-photo.ts'
import { useSlow } from './Veil.tsx'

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
  if (p.busy !== 'searching' || group.cartridgeId !== undefined) return null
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
  return scale.face ? t('photo.scale.fromFace') : (scale.object ?? '')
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

/** The scale and the holes. Without a scale, or with a guess, no value is right: the row then stands open and says so. */
export function ScaleAndHoles(props: CheckRowsProps): ReactElement | null {
  const { p, session, group, cartridge, onOtherCartridge } = props
  const { scale } = p
  const t = useText()
  const value = [useSource(scale), useSize(props)].filter(Boolean).join(' · ')
  const slow = useSlow(p.busy !== undefined)
  // the first search is still on its way; one that takes long can be helped with a scale by hand
  const isSearching = !scale && p.busy !== undefined
  if (isSearching && !slow) return null
  const isOpen = needsScale(p)
  return (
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
          {(isOpen || (p.hole !== undefined && sizeToTell(p) !== undefined)) && (
            <span className="photo-check-flag"> · {t('photo.flag')}</span>
          )}
        </>
      }
    >
      <Stack gap="sm">
        {!isSearching && <Text size="sm">{scaleText(scale, t)}</Text>}
        <Group gap="xs">
          {p.isGuess && (
            <Button variant="default" onClick={p.acceptScale}>
              {t('photo.scaleIsRight')}
            </Button>
          )}
          <Button variant="default" onClick={() => p.setByHand(true)}>
            {t('photo.setScale')}
          </Button>
        </Group>
        <HoleSize p={p} session={session} group={group} cartridge={cartridge} onCartridge={onOtherCartridge} />
      </Stack>
    </Fold>
  )
}
