/** Photos dropped on the window, taken where a photo is chosen. */
import { Alert, Box, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, useEffect, useEffectEvent, useRef, useState } from 'react'
import { holdsFiles } from './refuse-drops.ts'

type Problem = 'photo.dropOne' | 'photo.noPhoto'

/** The one photo among dropped files, or why there is none; some systems give HEIC no type. */
function photoIn(files: FileList | undefined): File | Problem {
  const [file, ...more] = files ?? []
  if (more.length > 0) return 'photo.dropOne'
  return file && (file.type.startsWith('image/') || /\.hei[cf]$/i.test(file.name)) ? file : 'photo.noPhoto'
}

/** Whether `element` is in the window on top, or on the page while no window is open. */
function isOnTop(element: Element): boolean {
  const top = [...document.querySelectorAll('[role="dialog"]')].at(-1)
  return !top || top.contains(element)
}

/** Takes a photo dropped anywhere on the window while it is on the screen and under no open window, shows so during the drag, and says why it takes no other file. */
export function PhotoDrop({ onPhoto }: { onPhoto: (photo: File) => void }): ReactElement {
  const t = useText()
  const [over, setOver] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const box = useRef<HTMLDivElement>(null)
  const onDrag = useEffectEvent((e: DragEvent) => {
    // hidden, or under a sheet
    if (!holdsFiles(e) || !box.current?.checkVisibility() || !isOnTop(box.current)) return
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
    setOver(e.type === 'dragover')
    if (e.type !== 'drop') return
    const photo = photoIn(e.dataTransfer?.files)
    setProblem(photo instanceof File ? undefined : photo)
    if (photo instanceof File) onPhoto(photo)
  })
  useEffect(() => {
    const listener = (e: DragEvent) => onDrag(e)
    // no element is entered: the drag left the window
    const onLeave = (e: DragEvent) => e.relatedTarget === null && setOver(false)
    window.addEventListener('dragover', listener)
    window.addEventListener('drop', listener)
    window.addEventListener('dragleave', onLeave)
    return () => {
      window.removeEventListener('dragover', listener)
      window.removeEventListener('drop', listener)
      window.removeEventListener('dragleave', onLeave)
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
