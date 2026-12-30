/** The paper every printed page has in common: its margins, its foot, and that it is there only while something is printed. */
import { Button, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { useCatalogueFailed } from './catalog.ts'
import printCss from './print.css?inline'
import { printIcon } from './print.tsx'
import { takesLoad } from './print-load.tsx'
import { useScoring } from './scoring.ts'
import { canPrint, maker, printPage } from './ui.tsx'

/** The margins, with room for the holes of a folder at the left, and at the top of a page that lies across. In the one below, where the browser can: whose it is and the number of the page. In the middle and close to the text: the head and the foot of the browser stand in the corners, at the edge of the paper. */
const pageOf = (text: string) => `@page {
  margin: 15mm 10mm 14mm 20mm;
  font: 7.5pt system-ui, sans-serif;
  color: #000;
  @bottom-center { content: ${cssText(`${text} · ${maker} · `)} counter(page) " / " counter(pages); vertical-align: top; padding-top: 2mm }
}`

/** `text` as a string of CSS inside a style element. */
const cssText = (text: string) => `"${text.replaceAll(/["\\<\n\r\f]/g, (c) => `\\${c.codePointAt(0)?.toString(16)} `)}"`

/** Whether the page to print is there: from just before the browser takes it to the next touch or key; and whether that has the load. */
export function useOnPaper(): false | { withLoad: boolean } {
  const [isOn, setOn] = useState<false | { withLoad: boolean }>(false)
  useEffect(() => {
    const before = () => {
      const withLoad = takesLoad()
      flushSync(() => setOn({ withLoad }))
    }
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

/** Names the tab while it is printed: the browser may print that, and names the file by it. */
export function usePaperTitle(title: string | undefined): void {
  useLayoutEffect(() => {
    const before = document.title
    if (title) document.title = `${title}, ${maker}`
    return () => {
      if (title) document.title = before
    }
  }, [title])
}

/** The margins and the foot of a page; `foot` says what it is, a long name ends early. */
export const PrintFoot = ({ foot }: { foot: string }): ReactElement => (
  <style>{pageOf(foot.length > 60 ? `${foot.slice(0, 60)}…` : foot)}</style>
)

/** The browser prints without the catalogue too: then faces, scores and names are missing. */
function CatalogueMissing(): ReactElement | null {
  const t = useText()
  const { faces, disciplines, cartridges } = useScoring()
  const failed = useCatalogueFailed()
  if (faces && disciplines && cartridges) return null
  return <Text fw={700}>{t(failed ? 'catalogue.notLoaded' : 'print.loading')}</Text>
}

/** A page of its own in place of the screen; `whole` when all it shows is loaded, whatever else of the catalogue is not. */
export const PrintPage = (props: { foot: string; whole?: boolean; children: ReactNode }): ReactElement =>
  createPortal(
    <div className="print-sheet">
      {/* here, so that it is for this page alone */}
      <style>{printCss}</style>
      {!props.whole && <CatalogueMissing />}
      {props.children}
      <PrintFoot foot={props.foot} />
    </div>,
    document.body,
  )

/** The button that opens the print window, where there is one; beside a title on a phone its sign alone. */
export function PrintNow({ disabled = false }: { disabled?: boolean }): ReactElement | null {
  const t = useText()
  if (!canPrint()) return null
  return (
    <Button
      variant="default"
      className="on-screen print-now"
      leftSection={printIcon}
      disabled={disabled}
      onClick={() => void printPage()}
    >
      {t('print')}
    </Button>
  )
}
