/** On the page of a record with statistics: what it is, right under the title, and the way past the statistics to what else is known of it. */
import { Anchor, Box, Text, Title } from '@mantine/core'
import { unbroken, useText } from '@rangefoundry/range-ui'
import { addEnglish, enDiscipline } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useRef } from 'react'

addEnglish(enDiscipline)

/** The heading over the details, and the line of `facts` with the way to it. */
export function useDetails(): {
  heading: ReactElement
  line: (facts?: readonly (string | false | undefined)[]) => ReactElement
} {
  const t = useText()
  const details = useRef<HTMLHeadingElement>(null)
  const toDetails = () => {
    details.current?.scrollIntoView()
    details.current?.focus({ preventScroll: true })
  }
  return {
    heading: (
      <Title ref={details} order={2} size="h3" tabIndex={-1} mt="xl" mb="xs">
        {t('discipline.details')}
      </Title>
    ),
    line: (facts = []) => (
      <Box mt="-sm" mb="sm">
        <Text size="sm" c="dimmed">
          {facts
            .filter((x) => typeof x === 'string')
            .map(unbroken)
            .join(' · ')}
        </Text>
        <Text className="link-line">
          <Anchor component="button" type="button" onClick={toDetails}>
            {t('discipline.details')}
            <span aria-hidden="true">{'\u00a0↓'}</span>
          </Anchor>
        </Text>
      </Box>
    ),
  }
}
