import { Text } from '@mantine/core'
import { type ReactNode, useState } from 'react'
import { useText } from './text.ts'

/** Rows a long list shows at first, and adds when the user scrolls to its end. */
const listed = 50

/** How many of the `total` rows of a long list to show, and what stands at its end: it says how many are left, and adds more once it comes into view. */
export function useMoreRows(total: number): [shown: number, end: ReactNode] {
  const t = useText()
  const [shown, setShown] = useState(listed)
  // set anew at each render, so it also adds more when the end is still in view
  const addAtEnd = (end: HTMLElement | null) => {
    const observer = new IntersectionObserver((seen) => {
      if (seen.some((e) => e.isIntersecting)) setShown((n) => n + listed)
    })
    if (end) observer.observe(end)
    return () => observer.disconnect()
  }
  const end = total > shown && (
    <Text ref={addAtEnd} size="sm" c="dimmed" p="xs">
      {t('picker.more', { n: total - shown })}
    </Text>
  )
  return [shown, end]
}
