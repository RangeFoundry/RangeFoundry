import { Refusal } from './refusal.ts'

const verifyUrl = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const verifyTimeout = 10_000
/** The longest token the bot check makes. */
const maxToken = 2048

/** The sender as the limits count it: an IPv4 address, or the /64 network of an IPv6 one, which is one connection. */
export function network(request: Request): string {
  const ip = request.headers.get('CF-Connecting-IP') ?? ''
  if (!ip.includes(':')) return ip
  const [head = [], tail = []] = ip.split('::').map((half) => half.split(':').filter(Boolean))
  const zeros = Array.from({ length: Math.max(0, 8 - head.length - tail.length) }, () => '0')
  return [...head, ...zeros, ...tail].slice(0, 4).join(':')
}

/** Refuses a sender over the rate limit; uploads and deletes count apart. */
export async function checkRate(request: Request, limiter: RateLimit): Promise<void> {
  const { success } = await limiter.limit({ key: `${request.method} ${network(request)}` })
  if (!success) throw new Refusal(429, 'too-many')
}

/** Refuses a request without a fresh bot check token from one of `hostnames`, also when the check does not answer. */
export async function checkBot(request: Request, secret: string, hostnames: readonly string[]): Promise<void> {
  const token = request.headers.get('Turnstile-Token')
  if (!token || token.length > maxToken) throw new Refusal(403, 'bot-check')
  let result: { success?: unknown; hostname?: unknown }
  try {
    const response = await fetch(verifyUrl, {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(verifyTimeout),
    })
    if (!response.ok) throw new Error('no answer')
    result = await response.json()
  } catch {
    throw new Refusal(503, 'try-later')
  }
  if (result.success !== true || typeof result.hostname !== 'string' || !hostnames.includes(result.hostname)) {
    throw new Refusal(403, 'bot-check')
  }
}
