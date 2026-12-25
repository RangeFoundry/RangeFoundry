/** Keeps `--view-top` and `--view-height` on the page while a phone's keyboard covers a part of it, which no CSS unit tells on every phone. The `Sheet` of range-ui stays inside them. */
export function followKeyboard(): void {
  const view = window.visualViewport
  if (!view) return
  const { style } = document.documentElement
  const follow = () => {
    // a zoomed page has a small viewport too, and no keyboard
    if (view.scale > 1.01 || window.innerHeight - view.height < 100) {
      style.removeProperty('--view-top')
      style.removeProperty('--view-height')
    } else {
      style.setProperty('--view-top', `${view.offsetTop}px`)
      style.setProperty('--view-height', `${view.height}px`)
    }
  }
  view.addEventListener('resize', follow)
  view.addEventListener('scroll', follow)
}
