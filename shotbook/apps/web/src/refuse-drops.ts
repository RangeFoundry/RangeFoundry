/** Files dropped on the window, which the browser must not open in place of the app; PhotoDrop.tsx takes photos where one is chosen. */

export const holdsFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') === true

function refuse(e: DragEvent): void {
  const field = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
  if (field && !holdsFiles(e)) return
  e.preventDefault()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'none'
}

/** Keeps the browser from leaving the app for a dropped file, picture or link; text still drops into the fields. */
export function refuseDrops(): void {
  window.addEventListener('dragover', refuse)
  window.addEventListener('drop', refuse)
}
