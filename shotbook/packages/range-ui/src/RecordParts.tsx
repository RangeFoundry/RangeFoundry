/** Pieces the lists and the pages of the catalogue share. */
import { Anchor, type AnchorProps, Box, Stack, Table, Text } from '@mantine/core'
import type { ReactElement, ReactNode } from 'react'
import { useText } from './text.ts'

export type RecordKind = 'cartridges' | 'faces' | 'disciplines' | 'federations'

/** A link to the page of a record, drawn by the app, which knows its addresses. */
export type RecordLink = (kind: RecordKind, record: { id: string; name: string }) => ReactNode

/** Records under each other: the name as a link and one line of facts. */
export function RecordRows(props: {
  label: string
  rows: readonly { id: string; name: ReactNode; facts?: string | undefined }[]
}): ReactElement {
  return (
    <Stack component="ul" gap={0} p={0} m={0} style={{ listStyle: 'none' }} aria-label={props.label}>
      {props.rows.map((r) => (
        <Box component="li" key={r.id} py={6} style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
          <Text py={4}>{r.name}</Text>
          {r.facts && (
            <Text size="sm" c="dimmed">
              {r.facts}
            </Text>
          )}
        </Box>
      ))}
    </Stack>
  )
}

/** What a record states, one fact to a row; those without a value are left out. */
export function Facts({
  label,
  facts,
}: {
  label: string
  facts: readonly [name: string, value: ReactNode][]
}): ReactElement {
  return (
    <Table aria-label={label} verticalSpacing="xs" mb="lg">
      <Table.Tbody>
        {facts
          .filter(([, value]) => value !== undefined)
          .map(([name, value]) => (
            <Table.Tr key={name}>
              <Table.Th scope="row" fw={400} w="45%">
                {name}
              </Table.Th>
              <Table.Td>{value}</Table.Td>
            </Table.Tr>
          ))}
      </Table.Tbody>
    </Table>
  )
}

/** A link to another site, named after it or as `children` say, which opens in a new tab and says so. */
export function ExternalLink({
  href,
  children,
  ...look
}: AnchorProps & { href: string; children?: ReactNode }): ReactElement {
  const t = useText()
  const { hostname } = new URL(href)
  return (
    <Anchor href={href} target="_blank" rel="noreferrer" py={10} style={{ overflowWrap: 'anywhere' }} {...look}>
      {children ?? hostname.replace(/^www\./, '')}{' '}
      <svg
        role="img"
        aria-label={t('library.newTab')}
        width="0.9em"
        height="0.9em"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
      </svg>
    </Anchor>
  )
}
