/** The paper every printed page has in common: its margins, its foot, and that it is there only while something is printed. */
import { Button, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import printCss from './print.css?inline'
import { printIcon } from './print.tsx'
import { canPrint, maker } from './ui.tsx'

/** The margins, with room for the holes of a folder at the left, and at the top of a page that lies across. In them on every page, where the browser can: whose it is and the number of the page. The other browsers put a head of their own there. */
const pageOf = (text: string) => `@page {
  margin: 20mm 12mm 16mm 22mm;
  font: 8pt system-ui, sans-serif;
  color: #495057;
  @bottom-left { content: ${cssText(text)} }
  @bottom-center { content: ${cssText(maker)} }
  @bottom-right { content: counter(page) " / " counter(pages) }
}`

/** `text` as a string of CSS inside a style element; a long name ends early. */
const cssText = (text: string) =>
  `"${(text.length > 60 ? `${text.slice(0, 60)}…` : text).replaceAll(
    /["\\<\n\r\f]/g,
    (c) => `\\${c.codePointAt(0)?.toString(16)} `,
  )}"`

/** Whether the page to print is there: from just before the browser takes it to the next touch or key. */
export function useOnPaper(): boolean {
  const [isOn, setOn] = useState(false)
  useEffect(() => {
    const before = () => flushSync(() => setOn(true))
    // not `afterprint`: an iPhone fires it while its print window is still open (WebKit bug 245171)
    const after = () => setOn(false)
    window.addEventListener('beforeprint', before)
    window.addEventListener('pointerdown', after)
    window.addEventListener('keydown', after)
    return () => {
      window.removeEventListener('beforeprint', before)
      window.removeEventListener('pointerdown', after)
      window.removeEventListener('keydown', after)
    }
  }, [])
  return isOn
}

/** The margins and the foot of a page; `foot` says at the left what it is. The other browsers get who made it at the end. */
export const PrintFoot = ({ foot }: { foot: string }): ReactElement => (
  <>
    <style>{pageOf(foot)}</style>
    {!('CSSMarginRule' in window) && (
      <Text size="xs" c="dimmed" mt="sm" className="on-paper">
        {maker}
      </Text>
    )}
  </>
)

/** A page of its own in place of the screen. */
export const PrintPage = ({ foot, children }: { foot: string; children: ReactNode }): ReactElement =>
  createPortal(
    <div className="print-sheet">
      {/* here, so that it is for this page alone */}
      <style>{printCss}</style>
      {children}
      <PrintFoot foot={foot} />
    </div>,
    document.body,
  )

/** The button that opens the print window, where there is one. */
export function PrintNow({ disabled = false }: { disabled?: boolean }): ReactElement | null {
  const t = useText()
  if (!canPrint()) return null
  return (
    <Button
      variant="default"
      className="on-screen"
      leftSection={printIcon}
      disabled={disabled}
      onClick={() => window.print()}
    >
      {t('print')}
    </Button>
  )
}
