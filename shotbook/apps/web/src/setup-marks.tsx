/** Says that suggested values are not set yet, and where they come from. */
import { Text, VisuallyHidden } from '@mantine/core'
import { unbroken, useText } from '@rangefoundry/range-ui'
import { type SetupKey, setupKeys, withSetup } from '@rangefoundry/session-model'
import type { ReactElement, ReactNode } from 'react'
import { useSetupText } from './setup-text.ts'
import type { Sources, Suggested } from './suggestions.ts'

type Source = NonNullable<Sources[SetupKey]>

/** Gives the whole sentence for a value that stands alone: "From the session, not set yet". */
export function useNotSet(): (source: Source | undefined) => string {
  const t = useText()
  return (source = 'earlier') => t('setup.notSet', { source: t(`setup.from.${source}`) })
}

const Quiet = ({ children }: { children: ReactNode }) => (
  <Text component="span" display="inline-block" size="xs" fw={400} c="dimmed">
    {children}
  </Text>
)

/** Gives what a row says of its suggestions: one sentence where all have one source and it shows nothing else, `isAlone`; else a heading and each value once, with its source. */
export function useSetupMarks(): (of: Suggested, isAlone: boolean) => ReactNode {
  const t = useText()
  const [textOf, notSet] = [useSetupText(), useNotSet()]
  return ({ suggested, from }, isAlone) => {
    const sources = Map.groupBy(
      setupKeys.filter((key) => suggested[key] !== undefined),
      (key) => from[key] ?? 'earlier',
    )
    const [first] = sources.keys()
    if (isAlone && sources.size <= 1) return first && notSet(first)
    return (
      <>
        {t('setup.suggestions')}
        {[...sources].map(([source, keys]) => (
          <Text key={source} component="span" display="block" size="sm" fw={400} lh={1.35}>
            {unbroken(
              textOf(
                withSetup({}, { ...Object.fromEntries(keys.map((key) => [key, suggested[key]])), lot: suggested.lot }),
              ),
            )}{' '}
            <Quiet>{t(`setup.from.${source}`)}</Quiet>
          </Text>
        ))}
      </>
    )
  }
}

/** The heading over the values of a setup, once several are suggested, and the mark of each suggested one: a source that all share stands in the heading. A screen reader hears the whole sentence at each value. */
export function useMarksBelow({ suggested, from }: Suggested): {
  heading: ReactElement | undefined
  markOf: (key: SetupKey) => ReactNode
} {
  const t = useText()
  const notSet = useNotSet()
  const keys = setupKeys.filter((key) => suggested[key] !== undefined)
  const sources = new Set(keys.map((key) => from[key] ?? 'earlier'))
  const [shared] = sources.size === 1 ? sources : []
  const isOne = keys.length === 1
  return {
    heading:
      keys.length > 1 ? (
        <Text size="sm" fw={700} mb={4}>
          {t('setup.suggestions')} {shared && <Quiet>{t(`setup.from.${shared}`)}</Quiet>}
        </Text>
      ) : undefined,
    markOf: (key) => {
      const source = from[key] ?? 'earlier'
      if (isOne) return notSet(source)
      return (
        <>
          <VisuallyHidden component="span">{notSet(source)}</VisuallyHidden>
          {!shared && (
            <span aria-hidden="true">
              <Quiet>{t(`setup.from.${source}`)}</Quiet>
            </span>
          )}
        </>
      )
    },
  }
}
