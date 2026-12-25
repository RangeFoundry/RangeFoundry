/** The upload Worker: `POST /photos/<id>` stores a photo the user shares, `DELETE /photos/<id>` removes it. */
import { checkBot, checkRate, network } from './guard.ts'
import { Refusal } from './refusal.ts'
import { declaredSize, deleteSecret, randomId, readUpload } from './request.ts'
import { checkRoom, countSender, remove, store } from './store.ts'

interface Env {
  BUCKET: R2Bucket
  LIMITER: RateLimit
  ALLOWED_ORIGINS: string
  TURNSTILE_HOSTNAMES: string
  RIGHTS_TO: string
  TURNSTILE_SECRET: string
}

const refuse = ({ status, code }: Refusal) => Response.json({ error: code }, { status })

async function checkSender(request: Request, env: Env): Promise<void> {
  await checkRate(request, env.LIMITER)
  await checkBot(request, env.TURNSTILE_SECRET, env.TURNSTILE_HOSTNAMES.split(/\s+/).filter(Boolean))
}

async function upload(request: Request, id: string, env: Env, ctx: ExecutionContext): Promise<Response> {
  const size = declaredSize(request)
  const secret = deleteSecret(request)
  await checkSender(request, env)
  const submission = await readUpload(request, size, env.RIGHTS_TO)
  await checkRoom(env.BUCKET)
  await countSender(env.BUCKET, network(request), env.TURNSTILE_SECRET)
  const stored = store(env.BUCKET, { ...submission, id, secret })
  // a sender who hangs up does not stop it halfway
  ctx.waitUntil(Promise.allSettled([stored]))
  await stored
  return new Response(null, { status: 201 })
}

async function erase(request: Request, id: string, env: Env, ctx: ExecutionContext): Promise<Response> {
  const secret = deleteSecret(request)
  await checkSender(request, env)
  const removed = remove(env.BUCKET, {
    id,
    secret,
    countNew: () => countSender(env.BUCKET, network(request), env.TURNSTILE_SECRET),
  })
  ctx.waitUntil(Promise.allSettled([removed]))
  await removed
  return new Response(null, { status: 204 })
}

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Methods': 'POST, DELETE',
        'Access-Control-Allow-Headers': 'Authorization, Turnstile-Token',
        'Access-Control-Max-Age': '86400',
      },
    })
  }
  const { pathname } = new URL(request.url)
  const act = request.method === 'POST' ? upload : erase
  if (!['POST', 'DELETE'].includes(request.method) || !pathname.startsWith('/photos/')) {
    throw new Refusal(404, 'not-found')
  }
  return act(request, randomId(pathname.slice('/photos/'.length)), env, ctx)
}

async function answer(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  try {
    return await route(request, env, ctx)
  } catch (error) {
    if (error instanceof Refusal) return refuse(error)
    // seen only in a live log the owner opens; the sender learns nothing of it
    console.error(error)
    return refuse(new Refusal(500, 'try-later'))
  }
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin')
    const allowed = origin !== null && env.ALLOWED_ORIGINS.split(/\s+/).filter(Boolean).includes(origin)
    const response = allowed ? await answer(request, env, ctx) : refuse(new Refusal(403, 'origin'))
    response.headers.set('Vary', 'Origin')
    if (allowed) response.headers.set('Access-Control-Allow-Origin', origin)
    return response
  },
} satisfies ExportedHandler<Env>
