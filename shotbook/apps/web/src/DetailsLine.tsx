/** On the page of a record with statistics: what it is, right under the title, and the way past the statistics to what else is known of it. */
import { Anchor, Box, Group, Text, Title } from '@mantine/core'
import { unbroken, useText } from '@rangefoundry/range-ui'
import { addEnglish, enDiscipline } from '@rangefoundry/shotbook-texts'
import { Fragment, type ReactElement, useRef } from 'react'

addEnglish(enDiscipline)

/** A heading further down the page, and the way to it: "Details ↓". */
export function useSection(title: string): { heading: ReactElement; link: ReactElement } {
  const heading = useRef<HTMLHeadingElement>(null)
  const go = () => {
    heading.current?.scrollIntoView()
    heading.current?.focus({ preventScroll: true })
  }
  return {
    heading: (
      <Title ref={heading} order={2} size="h3" tabIndex={-1} mt="xl" mb="xs">
        {title}
      </Title>
    ),
    link: (
      <Anchor component="button" type="button" onClick={go}>
        {title}
        <span aria-hidden="true">{'\u00a0↓'}</span>
      </Anchor>
    ),
  }
}

/** The heading over the details, and the line of `facts` with the way to it, after the ways to what else `links` lead to. */
export function useDetails(): {
  heading: ReactElement
  line: (facts?: readonly (string | false | undefined)[], links?: readonly ReactElement[]) => ReactElement
} {
  const t = useText()
  const { heading, link } = useSection(t('discipline.details'))
  return {
    heading,
    line: (facts = [], links = []) => (
      <Box mt="-sm" mb="sm">
        <Text size="sm" c="dimmed">
          {facts
            .filter((x) => typeof x === 'string')
            .map(unbroken)
            .join(' · ')}
        </Text>
        <Group gap="0 var(--mantine-spacing-lg)" className="link-line">
          {[...links, link].map((l, i) => (
            <Fragment key={i}>{l}</Fragment>
          ))}
        </Group>
      </Box>
    ),
  }
}
