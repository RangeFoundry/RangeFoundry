/** The parts of the app the guides show at a step: its own components with the sample session, in the language, units and colours of the user. */
import { ActionIcon, Button, Checkbox, Group, Paper, SimpleGrid, Stack, Table, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { formatNumber, formatQuantity } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import {
  type Display,
  forSizes,
  GroupStats,
  ModeSwitch,
  OptionButton,
  overlayLines,
  SessionList,
  shown,
  signed,
  useText,
  ValueButton,
  VelocityStats,
} from '@rangefoundry/range-ui'
import type { PictureName } from '@rangefoundry/shotbook-guides'
import { addEnglish, enCompare } from '@rangefoundry/shotbook-texts'
import type { ReactElement, ReactNode } from 'react'
import { useTargetFaces } from './catalog.ts'
import { type DrawingName, Drawn, Finger } from './guide-pictures.tsx'
import { holes, score, session, setups, speeds, stats } from './guide-sample.ts'
import { useGroupLayout } from './layout.ts'
import { PhotoField } from './PhotoWays.tsx'
import { useSettings } from './settings.tsx'
import { Icon, MenuButton, wrapping } from './ui.tsx'

addEnglish(enCompare)

/** Nothing: what the buttons in a picture do. */
const still = () => {}

/** The name of the face in the pictures, in English until the catalogue is there. */
const useFaceName = () => findById(useTargetFaces() ?? [], 'issf-50m-rifle')?.name ?? '50m Rifle Target'

/** What to tap in a picture, with a finger on it. */
const Tap = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="guide-tap">
    {children}
    <svg viewBox="-12 -2 32 34" aria-hidden="true">
      <Finger x={0} y={0} />
    </svg>
  </div>
)

/** What the one row says that holds the setup of a group on a phone; nothing on a wide screen, which has a box for each value. */
function useSetupRow(): string | undefined {
  const t = useText()
  const { side, low } = useGroupLayout()
  return side && !low ? undefined : [t('setup.cartridge'), t('setup.face'), t('setup.distance')].join(', ')
}

/** The chosen values in their strip. */
function Strip({ children }: { children: ReactNode }): ReactElement {
  return (
    <Paper withBorder px="xs" py={4} className="guide-strip">
      {children}
    </Paper>
  )
}

function Start(): ReactElement {
  const t = useText()
  return <PhotoField title={t('sessions.photo')} many onStart={still} />
}

const CameraView = (): ReactElement => (
  <Stack gap="sm" align="center">
    <Drawn name="camera" />
    <Tap>
      <div className="camera-shutter" />
    </Tap>
  </Stack>
)

const Missed = (): ReactElement => (
  <Stack gap="xs">
    <ModeSwitch value="add" onChange={still} />
    <Drawn name="missed" />
  </Stack>
)

function Unsure(): ReactElement {
  const t = useText()
  return (
    <Stack gap="xs">
      <Group gap={4} grow preventGrowOverflow={false} className="guide-tools">
        <Button {...wrapping} variant="light">
          {t('photo.isHole')}
        </Button>
        <Button {...wrapping} variant="default">
          {t('photo.deleteMark')}
        </Button>
        <Button {...wrapping} variant="default">
          {t('photo.done')}
        </Button>
      </Group>
      <Drawn name="unsure" />
    </Stack>
  )
}

function Face(): ReactElement {
  const t = useText()
  const faceName = useFaceName()
  const row = useSetupRow()
  return (
    <ValueButton
      label={row ?? t('setup.face')}
      value={undefined}
      suggestion={faceName}
      mark={t('setup.from.photo')}
      onClick={still}
    />
  )
}

function Cartridge(): ReactElement {
  const t = useText()
  const faceName = useFaceName()
  const row = useSetupRow()
  return (
    <Tap>
      <ValueButton label={row ?? t('setup.cartridge')} value={row && faceName} onClick={still} />
    </Tap>
  )
}

function Save(): ReactElement {
  const t = useText()
  return (
    <Tap>
      <Button {...wrapping} fullWidth>
        {t('photo.addShots', { n: holes.length })}
      </Button>
    </Tap>
  )
}

function Result(): ReactElement {
  const { display } = useSettings()
  return (
    <Stack gap="xs">
      <Strip>
        <GroupStats stats={stats} display={display} show={['shots', 'extremeSpread']} />
      </Strip>
      <Drawn name="result" />
    </Stack>
  )
}

/** The card of the session with its button on a phone; on a wide screen, with the arrow that saves it. */
function SessionMenu(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const phone = useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false })
  const label = t('session.saveFile')
  return (
    <div className="guide-session">
      <SessionList
        sessions={[session]}
        display={display}
        href={() => '#/sessions'}
        actions={() => (
          <Tap>
            {phone ? (
              <MenuButton aria-label={label} onClick={still} />
            ) : (
              <ActionIcon variant="subtle" color="gray" c="dimmed" aria-label={label}>
                <Icon d="M12 4v11M7 11l5 5l5-5M4 20h16" size={20} />
              </ActionIcon>
            )}
          </Tap>
        )}
      />
    </div>
  )
}

function VelocitiesRow(): ReactElement {
  const t = useText()
  return (
    <Tap>
      <ValueButton label={t('velocities.title')} value={undefined} empty={t('velocities.add')} onClick={still} />
    </Tap>
  )
}

/** A velocity as a chronograph of the user's unit lists it. */
const velocityText = ({ units, language }: Display, v: number) => formatQuantity('velocity', units, v, language)

function Import(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  return (
    <Stack gap="xs">
      <Button {...wrapping} variant="default">
        {t('import.open')}
      </Button>
      <div>
        <Text fw={600}>{t('import.paste')}</Text>
        <Paper withBorder px="sm" py={4} ff="monospace">
          {speeds.slice(0, 3).map((v) => (
            <div key={v}>{velocityText(display, v)}</div>
          ))}
        </Paper>
      </div>
    </Stack>
  )
}

/** Two shots, and one from the lane beside. */
function Ticks(): ReactElement {
  const { display } = useSettings()
  return (
    <Stack gap="xs">
      {[speeds[0], speeds[1], 640].map((v, i) => (
        <Checkbox
          key={v}
          checked={v !== 640}
          onChange={still}
          label={`${i + 1}: ${velocityText(display, v)} ${display.units.velocity.symbol}`}
        />
      ))}
    </Stack>
  )
}

function Mean(): ReactElement {
  const { display } = useSettings()
  return (
    <Strip>
      <VelocityStats stats={stats} display={display} show={['velocityMean', 'velocitySd']} />
    </Strip>
  )
}

function Values(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  return (
    <Paper withBorder radius="md">
      <Tap>
        <div className="fold-head">
          <Text fw={700}>{t('group.statistics')}</Text>
          <Icon d="M6 15l6-6l6 6" size={18} />
        </div>
      </Tap>
      <div className="fold-body guide-values">
        <GroupStats stats={stats} display={display} show={['shots', 'extremeSpread', 'meanRadius', 'cep']} />
      </div>
    </Paper>
  )
}

function OnTarget(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  return (
    <Stack gap="xs">
      <Tap>
        <OptionButton isOn onToggle={still} colour={overlayLines.extremeSpread.colour}>
          <span style={{ paddingInlineEnd: '3rem' }}>
            <Text component="span" display="block" size="xs" c="dimmed" lh={1.25}>
              {t('stat.extremeSpread')}
            </Text>
            <Text component="span" fw={700} size="sm" lh={1.25}>
              {shown('length', forSizes(display, stats.measured), stats.extremeSpread?.length ?? 0)}
            </Text>
          </span>
        </OptionButton>
      </Tap>
      <Drawn name="result" />
    </Stack>
  )
}

function Evenness(): ReactElement {
  const t = useText()
  return (
    <>
      <Drawn name="evenness" />
      <Text size="sm" className="guide-key" style={{ '--key': 'var(--mantine-color-blue-7)' }}>
        {t('stat.velocitySd')}
      </Text>
      <Text size="sm" className="guide-key" style={{ '--key': 'var(--mantine-color-orange-9)' }}>
        {t('stat.velocityEs')}
      </Text>
    </>
  )
}

const share = (x: number) => `${(100 * x) / 30}%`

/** The range that an SD of 10 stands for, on a scale from 0 to 30. */
function Ranges(): ReactElement {
  const t = useText()
  return (
    <Stack gap="xs">
      {(
        [
          [5, 6, 29],
          [20, 8, 15],
        ] as const
      ).map(([n, low, high]) => (
        <div key={n}>
          <Text size="sm">{t('count.shots', { n })}</Text>
          <div className="guide-range">
            <div style={{ left: share(low), right: share(30 - high) }}>
              <b>{low}</b>
              <b>{high}</b>
            </div>
            <span style={{ left: share(10) }} />
          </div>
        </div>
      ))}
    </Stack>
  )
}

function Note(): ReactElement {
  const t = useText()
  return <ValueButton label={t('session.notes')} value={t('note.newScope')} onClick={still} />
}

function Picks(): ReactElement {
  const t = useText()
  return (
    <Stack gap={6}>
      {([1, 2] as const).map((n) => (
        <Paper key={n} withBorder p="xs">
          <Checkbox checked onChange={still} label={t('group.defaultName', { n })} />
        </Paper>
      ))}
      <Tap>
        <Button {...wrapping} fullWidth>
          {t('nav.compare')}
        </Button>
      </Tap>
    </Stack>
  )
}

function Compared(): ReactElement {
  const t = useText()
  return (
    <>
      <Text fw={700} mb="xs">
        {t('compare.differs', { n: 1, name: 'B', values: `${t('stat.cep')} (${t('compare.cep.more')})` })}
      </Text>
      <Drawn name="compared" />
      {(['blue-6', 'orange-9'] as const).map((colour, i) => (
        <Text key={colour} size="sm" className="guide-key" style={{ '--key': `var(--mantine-color-${colour})` }}>
          {'AB'[i]}: {t('group.defaultName', { n: i + 1 })}
        </Text>
      ))}
    </>
  )
}

/** Three rows of the table: only the CEP is tested, and so shaded. */
function CompareTable(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { units, language } = forSizes(display, stats.measured)
  const text = (metres: number) => formatQuantity('length', units, metres, language)
  const [a, b] = setups
  return (
    <Table verticalSpacing={6} horizontalSpacing={6} style={{ fontVariantNumeric: 'tabular-nums' }}>
      <Table.Thead>
        <Table.Tr>
          {[t('compare.value'), 'A', 'B', 'B − A'].map((head) => (
            <Table.Th key={head}>{head}</Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {(['extremeSpread', 'meanRadius', 'cep'] as const).map((key) => {
          const [ofA, ofB] = [a.stats[key]?.length ?? 0, b.stats[key]?.length ?? 0]
          return (
            <Table.Tr key={key}>
              <Table.Td fw={600}>{`${t(`stat.${key}`)} (${units.length.symbol})`}</Table.Td>
              <Table.Td>{text(ofA)}</Table.Td>
              <Table.Td>{text(ofB)}</Table.Td>
              <Table.Td {...(key === 'cep' && { bg: 'var(--mantine-primary-color-light)' })}>
                {signed(text(ofB - ofA))}
              </Table.Td>
            </Table.Tr>
          )
        })}
      </Table.Tbody>
    </Table>
  )
}

/** How many of ten tries show that one setup spreads 2 or 1.5 times as much. */
function Tries(): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const shots = [5, 10, 20] as const
  return (
    <Table withRowBorders={false} verticalSpacing={6} horizontalSpacing={6}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th />
          {shots.map((n) => (
            <Table.Th key={n}>{t('count.shots', { n })}</Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {(
          [
            [2, [3, 7, 10]],
            [1.5, [1, 3, 6]],
          ] as const
        ).map(([times, shownIn]) => (
          <Table.Tr key={times}>
            <Table.Td fw={700}>{formatNumber(times, times === 2 ? 0 : 1, display.language)}×</Table.Td>
            {shownIn.map((n, i) => (
              <Table.Td key={shots[i]}>
                <svg viewBox="0 0 50 20" width="100%" style={{ maxWidth: '5rem' }} aria-hidden="true">
                  {Array.from({ length: 10 }, (_, dot) => (
                    <circle
                      key={dot}
                      cx={5 + 10 * (dot % 5)}
                      cy={dot < 5 ? 5 : 15}
                      r="3.6"
                      fill={dot < n ? 'var(--mantine-primary-color-filled)' : 'none'}
                      stroke={dot < n ? 'var(--mantine-primary-color-filled)' : 'var(--mantine-color-dimmed)'}
                    />
                  ))}
                </svg>
              </Table.Td>
            ))}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

/** The setup of a group without a discipline: what to tap to choose one. */
function Setup(): ReactElement {
  const t = useText()
  const faceName = useFaceName()
  const { display } = useSettings()
  const row = useSetupRow()
  const values = ['22 Long Rifle', faceName, shown('range', display, 50)] as const
  if (row !== undefined)
    return (
      <Tap>
        <ValueButton label={row} value={values.join(' · ')} twoLines onClick={still} />
      </Tap>
    )
  return (
    <SimpleGrid cols={2} spacing={4}>
      {(['setup.cartridge', 'setup.face', 'setup.distance'] as const).map((key, i) => (
        <ValueButton key={key} label={t(key)} value={values[i]} onClick={still} />
      ))}
      <Tap>
        <ValueButton label={t('setup.discipline')} value={undefined} onClick={still} />
      </Tap>
    </SimpleGrid>
  )
}

function Offer(): ReactElement {
  const t = useText()
  const faceName = useFaceName()
  const { display } = useSettings()
  return (
    <Paper withBorder p="xs">
      <Text size="sm" mb="xs">
        {t('setup.offer', { what: `${shown('range', display, 50)}, ${faceName}` })}
      </Text>
      <Group gap="xs" grow>
        <Button {...wrapping} px={4}>
          {t('setup.useBoth')}
        </Button>
        <Button {...wrapping} px={4} variant="default">
          {t('setup.keepMine')}
        </Button>
      </Group>
    </Paper>
  )
}

function Score(): ReactElement {
  const t = useText()
  return (
    <Stack gap="xs">
      <Strip>
        <div>
          <Text size="xs" c="dimmed" lh={1.25}>
            {t('stat.score')}
          </Text>
          <Text fw={700} lh={1.2}>
            {score}
          </Text>
        </div>
      </Strip>
      <Drawn name="shots" />
    </Stack>
  )
}

function FileMenu(): ReactElement {
  const t = useText()
  return (
    <Stack gap="xs">
      <Text fw={700}>{t('nav.sessions')}</Text>
      {(['sessions.withoutPhoto', 'file.open'] as const).map((key) => (
        <Button key={key} {...wrapping} variant="default" justify="flex-start">
          {t(key)}
        </Button>
      ))}
      <Tap>
        <Button {...wrapping} variant="default" justify="flex-start" fullWidth>
          {t('file.save')}
        </Button>
      </Tap>
      <Button {...wrapping} variant="default" justify="flex-start">
        {t('file.csv')}
      </Button>
    </Stack>
  )
}

/** The app among the others of a phone. */
const HomeScreen = (): ReactElement => (
  <div className="guide-home">
    {Array.from({ length: 4 }, (_, i) =>
      i === 1 ? <img key={i} src="./brand/shotbook-192.png" alt="" /> : <div key={i} />,
    )}
  </div>
)

const scenes = {
  start: Start,
  camera: CameraView,
  missed: Missed,
  unsure: Unsure,
  face: Face,
  save: Save,
  result: Result,
  cartridge: Cartridge,
  velocities: VelocitiesRow,
  import: Import,
  ticks: Ticks,
  mean: Mean,
  values: Values,
  onTarget: OnTarget,
  evenness: Evenness,
  ranges: Ranges,
  note: Note,
  picks: Picks,
  compared: Compared,
  table: CompareTable,
  tries: Tries,
  setup: Setup,
  offer: Offer,
  score: Score,
  menu: FileMenu,
  session: SessionMenu,
  homeScreen: HomeScreen,
} satisfies Partial<Record<PictureName, () => ReactElement>>

const isScene = (name: PictureName): name is keyof typeof scenes => name in scenes

/** The picture `name` of a step. It says nothing the words beside it do not, so a screen reader and the Tab key pass it by. */
export function GuidePicture({ name }: { name: PictureName }): ReactElement {
  if (isScene(name)) {
    const Scene = scenes[name]
    return (
      <div className="guide-scene" aria-hidden="true" inert>
        <Scene />
      </div>
    )
  }
  return <Drawn name={name satisfies DrawingName} />
}
