import {
  Alert,
  Box,
  Button,
  CheckIcon,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import {
  keepsMix,
  presetUnitIds,
  type Quantity,
  type UnitSettings,
  unitsOf,
  withOwnUnits,
  withPreset,
  withQuantity,
} from '@rangefoundry/locale-format'
import { ExternalLink, useText } from '@rangefoundry/range-ui'
import { isLanguage, languageNames, type TextKey } from '@rangefoundry/shotbook-texts'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { InstallSettings } from '../Install.tsx'
import { LegalLinks } from '../LegalLinks.tsx'
import { searchesOffline } from '../photo/files.ts'
import { modelMb } from '../photo/Veil.tsx'
import { sayNotDeleted } from '../photo-failure.ts'
import { deleteAllPhotos, photosUsed } from '../photos.ts'
import { useSettings } from '../settings.tsx'
import { sourceUrl } from '../settings-late.ts'
import { offersSharing, sharing } from '../share/index.ts'
import { SharedPhotos } from '../share/SharedPhotos.tsx'
import { ThemeChoice } from '../Theme.tsx'
import { AnchorLink, Confirm, Icon, PageHead } from '../ui.tsx'

export const Route = createFileRoute('/settings')({ component: SettingsScreen })

const heart = 'M12 20C5 15 3 12 3 8.5a4.5 4.5 0 0 1 9-1.5a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z'
const supportUrl = 'https://github.com/sponsors/eikelandin'

/** The quantities the app shows, each with a unit to choose apart from the preset. */
const quantities: readonly { q: Quantity; label: TextKey }[] = [
  { q: 'length', label: 'group.size' },
  { q: 'range', label: 'setup.distance' },
  { q: 'velocity', label: 'stat.velocity' },
  { q: 'correction', label: 'settings.angle' },
  { q: 'temperature', label: 'session.temperature' },
]

const device = 'device'

function LanguageChoice(): ReactElement {
  const t = useText()
  const { language, setLanguage } = useSettings()
  const [failed, setFailed] = useState(false)
  const choose = async (value: string | null) => {
    try {
      await setLanguage(isLanguage(value) ? value : undefined)
      setFailed(false)
    } catch (e) {
      console.error(e)
      setFailed(true)
    }
  }
  return (
    <Paper withBorder p="sm" mb="md">
      <Title order={2} size="h4" mb="xs">
        {t('settings.language')}
      </Title>
      <Select
        aria-label={t('settings.language')}
        allowDeselect={false}
        // no taller than its room, or the page scrolls the field away, and the list goes with it
        floatingHeight="viewport"
        value={language ?? device}
        data={[
          { value: device, label: t('settings.deviceLanguage') },
          ...Object.entries(languageNames).map(([value, label]) => ({ value, label })),
        ]}
        // as Mantine draws it, but in its own language for a screen reader
        renderOption={({ option, checked }) => (
          <>
            {checked && <CheckIcon className={Select.classes.optionsDropdownCheckIcon} />}
            <span lang={isLanguage(option.value) ? option.value : undefined}>{option.label}</span>
          </>
        )}
        error={failed && t('settings.languageNotLoaded')}
        onChange={(value) => void choose(value)}
      />
    </Paper>
  )
}

/** The mark on the preset: metric with bullets in grains differs from metric only in what is not shown. */
const markOf = ({ own, preset }: UnitSettings) => {
  if (own) return 'custom'
  return preset === 'us' ? 'us' : 'metric-grams'
}

function Units(): ReactElement {
  const t = useText()
  const { units, changeUnits } = useSettings()
  /** The settings before a change that took the place of a mix kept, and those since: a change in another tab ends the way back. */
  const [replaced, setReplaced] = useState<{ before: UnitSettings; since: UnitSettings }>()
  const control = useRef<HTMLDivElement>(null)
  const mark = markOf(units)
  const choose = (value: string) => {
    setReplaced(undefined)
    changeUnits((now) =>
      value === 'custom' ? withOwnUnits(now) : withPreset(now, value === 'us' ? 'us' : 'metric-grams'),
    )
  }
  const setUnit = (q: Quantity, id: string) => {
    let before = units
    const since = changeUnits((now) => {
      before = now
      return withQuantity(now, q, id)
    })
    if (keepsMix(before)) setReplaced({ before, since })
    else setReplaced(replaced?.since === before ? { ...replaced, since } : undefined)
  }
  const undo = ({ before, since }: { before: UnitSettings; since: UnitSettings }) => {
    // the button goes with the notice
    control.current?.querySelector<HTMLInputElement>(`input[value="${markOf(before)}"]`)?.focus()
    changeUnits((now) => (now === since ? before : now))
    setReplaced(undefined)
  }
  return (
    <Paper withBorder p="sm" mb="md">
      <Title order={2} size="h4" mb="xs">
        {t('settings.units')}
      </Title>
      <SegmentedControl
        ref={control}
        mb="sm"
        aria-label={t('settings.preset')}
        value={mark}
        onChange={choose}
        data={[
          { value: 'metric-grams', label: t('settings.metric') },
          { value: 'us', label: t('settings.us') },
          { value: 'custom', label: t('settings.custom') },
        ]}
      />
      <div role="status">
        {replaced?.since === units && (
          <Alert p="xs" mb="sm">
            <Text size="sm" mb="xs">
              {t('settings.mixReplaced')}
            </Text>
            <Button variant="default" onClick={() => undo(replaced)}>
              {t('undo')}
            </Button>
          </Alert>
        )}
      </div>
      <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm">
        {quantities.map(({ q, label }) => {
          const shown = units.overrides[q] ?? presetUnitIds[units.preset][q]
          return (
            <Select
              key={q}
              label={t.message({ key: label })}
              allowDeselect={false}
              value={shown}
              data={Object.entries(unitsOf[q]).map(([id, unit]) => ({ value: id, label: unit.symbol }))}
              onChange={(id) => {
                if (id && id !== shown) setUnit(q, id)
              }}
            />
          )
        })}
      </SimpleGrid>
    </Paper>
  )
}

/** The photos kept with the groups: the space they use, and a way to delete them all. */
function Photos(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const [used, setUsed] = useState<Awaited<ReturnType<typeof photosUsed>>>()
  const [asking, setAsking] = useState(false)
  const [failed, setFailed] = useState(false)
  const [isReady, setReady] = useState<boolean>()
  useEffect(() => {
    photosUsed().then(setUsed, (e: unknown) => console.error(e))
  }, [])
  useEffect(() => {
    const ask = () => searchesOffline().then(setReady, (e: unknown) => console.error(e))
    void ask()
    // it may still be loading
    const timer = isReady ? undefined : setInterval(ask, 2000)
    return () => clearInterval(timer)
  }, [isReady])
  const deleteAll = async () => {
    try {
      await deleteAllPhotos()
      setFailed(false)
      sayNotDeleted(false)
      setUsed({ count: 0, bytes: 0 })
    } catch (e) {
      console.error(e)
      setFailed(true)
    }
  }
  const mb = ((used?.bytes ?? 0) / 1e6).toLocaleString(display.language, { maximumFractionDigits: 1 })
  return (
    <Paper withBorder p="sm" mb="md">
      <Title order={2} size="h4" mb="xs">
        {t('settings.photos')}
      </Title>
      <Text size="sm" mb="xs" aria-live="polite">
        {used && (used.count > 0 ? t('settings.photosUsed', { n: used.count, mb }) : t('settings.noPhotos'))}{' '}
        {t('settings.photosInfo')} {offersSharing && t('share.only')}
      </Text>
      {isReady !== undefined && (
        <Text size="sm" mb="xs">
          {isReady ? t('settings.searchReady') : t('settings.searchNotReady', { mb: modelMb(t) })}
        </Text>
      )}
      {used !== undefined && used.count > 0 && (
        <Button variant="default" color="red" onClick={() => setAsking(true)}>
          {t('settings.deletePhotos')}
        </Button>
      )}
      {failed && (
        <Alert color="red" variant="outline" p="xs" mt="sm" role="alert">
          {t('settings.photosNotDeleted')}
        </Alert>
      )}
      <Confirm
        opened={asking}
        title={t('settings.deletePhotos.title')}
        text={t('settings.deletePhotos.text')}
        action={t('delete')}
        onConfirm={() => void deleteAll()}
        onClose={() => setAsking(false)}
      />
    </Paper>
  )
}

function SettingsScreen(): ReactElement {
  const t = useText()
  return (
    <Box maw={680}>
      <PageHead title={t('nav.settings')} />
      <LanguageChoice />
      <Units />
      <Paper withBorder p="sm" mb="md">
        <Title order={2} size="h4" mb="xs">
          {t('settings.theme')}
        </Title>
        <ThemeChoice />
      </Paper>
      <Photos />
      <InstallSettings />
      <SharedPhotos sharing={sharing} />
      <Paper withBorder p="sm" mb="md">
        <Title order={2} size="h4">
          {t('settings.help')}
        </Title>
        <Text className="link-line">
          <AnchorLink to="/guide">{t('guide.title')}</AnchorLink>
        </Text>
        <LegalLinks />
      </Paper>
      <Stack gap={4}>
        <Text size="sm" c="dimmed">
          {t('settings.privacy')}
        </Text>
        <Text size="sm" c="dimmed">
          {t('settings.licence')}
        </Text>
        <Text size="sm" className="link-line">
          <AnchorLink to="/licenses">{t('licences.title')}</AnchorLink>
        </Text>
        <Text size="sm">
          <ExternalLink href={sourceUrl} inherit display="inline-block" py={12}>
            {t('settings.source')}
          </ExternalLink>
        </Text>
        <Text size="sm">
          <ExternalLink href={supportUrl} c="dimmed" inherit display="inline-block" py={12}>
            <Icon d={heart} size={14} /> {t('settings.support')}
          </ExternalLink>
        </Text>
      </Stack>
    </Box>
  )
}
