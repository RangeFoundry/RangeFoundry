/** Pieces the lists and the pages of the catalogue share. */
import { Anchor, type AnchorProps, Box, Flex, Stack, Table, Text } from '@mantine/core'
import type { ReactElement, ReactNode } from 'react'
import { unbroken } from './format.ts'
import { useText } from './text.ts'

export type RecordKind = 'cartridges' | 'faces' | 'disciplines' | 'federations'

/** A link to the page of a record, drawn by the app, which knows its addresses. */
export type RecordLink = (kind: RecordKind, record: { id: string; name: string }) => ReactNode

/** Records under each other: the name as a link, which takes a tap on the whole row, and one line of facts, with one of its `use` below, and at the right its `value`, which goes below them where there is no room. */
export function RecordRows(props: {
  label: string
  rows: readonly {
    id: string
    name: ReactNode
    facts?: string | undefined
    use?: string | undefined
    value?: ReactNode
  }[]
}): ReactElement {
  return (
    <Stack component="ul" gap={0} p={0} m={0} style={{ listStyle: 'none' }} aria-label={props.label}>
      {props.rows.map((r) => (
        <Box
          component="li"
          key={r.id}
          className="record-row"
          py={6}
          style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}
        >
          <Flex justify="space-between" align="center" columnGap="md" wrap="wrap">
            <Box flex="1 1 9rem" miw={0} style={{ overflowWrap: 'break-word' }}>
              <Text py={4}>{r.name}</Text>
              {r.facts && (
                <Text size="sm" c="dimmed">
                  {unbroken(r.facts)}
                </Text>
              )}
              {r.use && <Text size="sm">{unbroken(r.use)}</Text>}
            </Box>
            {r.value && (
              <Box ta="right" ml="auto" maw="100%" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {r.value}
              </Box>
            )}
          </Flex>
        </Box>
      ))}
    </Stack>
  )
}

/** What a record states, one fact to a row, in a narrow place the name above the value; those without a value are left out. */
export function Facts({
  label,
  facts,
}: {
  label: string
  facts: readonly [name: string, value: ReactNode][]
}): ReactElement {
  return (
    <Box className="facts" mb="lg">
      {/* the roles stay where the rows are no longer laid out as a table, which Safari may take for none */}
      <Table role="table" aria-label={label} verticalSpacing="xs">
        <Table.Tbody role="rowgroup">
          {facts
            .filter(([, value]) => value !== undefined)
            .map(([name, value]) => (
              <Table.Tr key={name} role="row">
                <Table.Th scope="row" role="rowheader" fw={400}>
                  {name}
                </Table.Th>
                <Table.Td role="cell">{value}</Table.Td>
              </Table.Tr>
            ))}
        </Table.Tbody>
      </Table>
    </Box>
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
    <Anchor href={href} target="_blank" rel="noreferrer" py={13} style={{ overflowWrap: 'anywhere' }} {...look}>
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
