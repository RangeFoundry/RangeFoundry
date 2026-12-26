import { SimpleGrid, Table, Text } from '@mantine/core'
import { type FaceRing, type Federation, isOwnFace, type TargetFace } from '@rangefoundry/range-catalog'
import { addEnglish, enFace } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { type Display, scoreText, shown, shownPair } from './format.ts'
import { ExternalLink, Facts, type RecordLink } from './RecordParts.tsx'
import { TargetView } from './TargetView.tsx'
import { useText } from './text.ts'

addEnglish(enFace)

type Zone = Pick<FaceRing, 'diameter' | 'height'>

/** The zones of a face from the outside in, each with its width, and its height where one has another. */
function Zones({ face, display }: { face: TargetFace; display: Display }): ReactElement {
  const t = useText()
  const zones: [string, Zone][] = face.rings.map((r) => [scoreText(r.value, display), r])
  if (face.innerTen)
    zones.push([t(face.rings.some((r) => r.value === 10) ? 'face.innerTen' : 'face.innerRing'), face.innerTen])
  const tall = zones.some(([, z]) => z.height)
  const text = (mm: number) => shown('length', display, mm / 1000)
  return (
    <Table aria-label={t('library.rings')} verticalSpacing={6} mb="lg">
      <Table.Thead>
        <Table.Tr>
          <Table.Th scope="col">{t('face.ring')}</Table.Th>
          <Table.Th scope="col" ta="right">
            {t('face.ringWidth')}
          </Table.Th>
          {tall && (
            <Table.Th scope="col" ta="right">
              {t('face.ringHeight')}
            </Table.Th>
          )}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {zones.map(([name, z]) => (
          <Table.Tr key={`${name} ${z.diameter.value}`}>
            <Table.Th scope="row" fw={400}>
              {name}
            </Table.Th>
            <Table.Td ta="right">{text(z.diameter.value)}</Table.Td>
            {tall && <Table.Td ta="right">{text((z.height ?? z.diameter).value)}</Table.Td>}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

/** A target face of the catalogue: its true shape beside what is printed on it and the size of every ring. */
export function FaceRecord(props: {
  face: TargetFace
  federation: Federation | undefined
  display: Display
  link: RecordLink
}): ReactElement {
  const t = useText()
  const { face, federation, display, link } = props
  const pair = (a: number, b: number) => shownPair('length', display, a / 1000, b / 1000)
  const by = federation ? link('federations', federation) : face.federation
  const { blackDiameter: black, blackHeight, paper, bulls } = face
  const blackSize = blackHeight ? pair(black.value, blackHeight.value) : shown('length', display, black.value / 1000)
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
      <TargetView label={t('library.faceNamed', { name: face.name })} display={display} face={face} />
      <div>
        <Facts
          label={face.name}
          facts={[
            [t('library.federation'), isOwnFace(face) ? undefined : by],
            // some targets have only lines
            [t('library.black'), black.value > 0 ? blackSize : undefined],
            [t('face.sheet'), paper && pair(paper.width.value, paper.height.value)],
            [t('face.bulls'), bulls?.length],
            [t('library.scoring'), face.decimal ? t('face.tenths') : undefined],
            [t('library.rules'), federation?.rules && <ExternalLink href={federation.rules} />],
          ]}
        />
        {face.rings.length > 0 ? <Zones face={face} display={display} /> : <Text>{t('score.noRings')}</Text>}
      </div>
    </SimpleGrid>
  )
}
