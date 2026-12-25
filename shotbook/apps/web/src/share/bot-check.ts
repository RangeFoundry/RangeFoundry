/** The bot check of the upload service. Its script comes from its maker's server, so it is loaded only to send or delete a shared photo. */

interface Turnstile {
  render: (
    host: HTMLElement,
    options: {
      sitekey: string
      appearance: 'interaction-only'
      retry: 'never'
      language: string
      callback: (token: string) => void
      'error-callback': (code: string) => boolean
      'timeout-callback': () => void
      'unsupported-callback': () => void
    },
  ) => string | undefined
  remove: (widget: string) => void
}

declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

const source = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
/** Time for the check, with what it may ask of the user, ms. */
const patience = 120_000

let loading: Promise<void> | undefined

function load(): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = source
    script.addEventListener('load', () => resolve())
    script.addEventListener('error', () => {
      script.remove()
      // a later try loads it again
      loading = undefined
      reject(new Error('The bot check did not load.'))
    })
    document.head.append(script)
  })
  return loading
}

/** A fresh token, which the server takes once. The check shows itself only when it needs the user: in the element with `data-bot-check`, else at the bottom of the page. */
export async function botToken(sitekey: string): Promise<string> {
  if (!window.turnstile) await load()
  const { turnstile } = window
  if (!turnstile) throw new Error('The bot check did not start.')
  const host = document.createElement('div')
  const place = document.querySelector('[data-bot-check]')
  if (!place) host.className = 'bot-check'
  ;(place ?? document.body).append(host)
  let widget: string | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = (why: string) => reject(new Error(`The bot check failed: ${why}`))
      timer = setTimeout(() => fail('no answer'), patience)
      widget = turnstile.render(host, {
        sitekey,
        appearance: 'interaction-only',
        retry: 'never',
        language: document.documentElement.lang,
        callback: resolve,
        'error-callback': (code) => {
          fail(code)
          return true
        },
        'timeout-callback': () => fail('timeout'),
        'unsupported-callback': () => fail('unsupported'),
      })
    })
  } finally {
    clearTimeout(timer)
    if (widget !== undefined) turnstile.remove(widget)
    host.remove()
  }
}
