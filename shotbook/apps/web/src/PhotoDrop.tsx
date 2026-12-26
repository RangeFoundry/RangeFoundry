/** Photos dropped on the window or pasted, taken where a photo is chosen. */
import { Alert, Box, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, useEffect, useEffectEvent, useRef, useState } from 'react'
import { holdsFiles } from './refuse-drops.ts'

type Problem = 'photo.dropOne' | 'photo.noPhoto'

/** The dropped files, or why none is taken: one alone has to be a photo, of several each says so on its turn. Some systems give HEIC no type. */
function photosIn(files: FileList | undefined, many: boolean): File[] | Problem {
  const all = [...(files ?? [])]
  if (all.length > 1) return many ? all : 'photo.dropOne'
  return all.some((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name)) ? all : 'photo.noPhoto'
}

/** Whether `element` is in the window on top, or on the page while no window is open. */
function isOnTop(element: Element): boolean {
  const top = [...document.querySelectorAll('[role="dialog"]')].at(-1)
  return !top || top.contains(element)
}

/** Takes a photo, or with `many` several, dropped anywhere on the window or pasted while it is on the screen and under no open window, shows so during the drag, and says why it takes no other file. */
export function PhotoDrop({
  many = false,
  onPhotos,
}: {
  many?: boolean
  onPhotos: (photos: File[]) => void
}): ReactElement {
  const t = useText()
  const [over, setOver] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const box = useRef<HTMLDivElement>(null)
  // not hidden, nor under a sheet
  const isShown = () => box.current?.checkVisibility() === true && isOnTop(box.current)
  const take = (files: FileList | undefined) => {
    const photos = photosIn(files, many)
    const isProblem = typeof photos === 'string'
    setProblem(isProblem ? photos : undefined)
    if (!isProblem) onPhotos(photos)
  }
  const onPaste = useEffectEvent((e: ClipboardEvent) => {
    const files = e.clipboardData?.files
    // a copied table is a picture too: a field takes its text
    if (!files?.length || (e.target instanceof Element && e.target.closest('input, textarea')) || !isShown()) return
    e.preventDefault()
    take(files)
  })
  const onDrag = useEffectEvent((e: DragEvent) => {
    if (!holdsFiles(e) || !isShown()) return
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    setOver(e.type === 'dragover')
    if (e.type === 'drop') take(e.dataTransfer?.files)
  })
  useEffect(() => {
    const listener = (e: DragEvent) => onDrag(e)
    const paste = (e: ClipboardEvent) => onPaste(e)
    // no element is entered: the drag left the window
    const onLeave = (e: DragEvent) => e.relatedTarget === null && setOver(false)
    window.addEventListener('dragover', listener)
    window.addEventListener('drop', listener)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('dragover', listener)
      window.removeEventListener('drop', listener)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('paste', paste)
    }
  }, [])
  return (
    <Box ref={box} aria-live="polite">
      {over && (
        <div className="photo-drop">
          <Text fw={700} size="xl">
            {t('photo.dropHere')}
          </Text>
        </div>
      )}
      {problem && (
        <Alert color="red" variant="outline" p="xs" mb="sm">
          {t(problem)}
        </Alert>
      )}
    </Box>
  )
}
