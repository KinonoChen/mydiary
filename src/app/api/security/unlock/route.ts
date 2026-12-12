import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { attemptLimit } from '@/lib/auth-limit'
import { browserLock, markBrowser } from '@/lib/browser-lock'
import { prisma } from '@/lib/prisma'
import { factorKey, sealFactor, unchanged, verifyFactor } from '@/lib/two-factor'

const limit = attemptLimit(8, 300_000)

export async function POST(request: Request) {
  if (request.headers.get('X-MyDiary') !== 'unlock' ||
    !request.headers.get('content-type')?.startsWith('application/json') ||
    ['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site') ?? '')) {
    return new Response(null, { status: 403 })
  }
  const session = await getServerSession(authOptions)
  if (!session) return new Response(null, { status: 401 })
  if (!session.locked) return new Response(null, { status: 204 })
  const id = session.sessionId
  if (!limit.take(id)) return new Response(null, { status: 429 })
  const code = (await request.json().catch(() => null))?.code
  if (typeof code !== 'string' || !/^[0-9]{6}$/.test(code)) return new Response(null, { status: 400 })
  if (!/^[a-f0-9]{64}$/.test(request.headers.get('x-mydiary-tab') ?? '')) {
    return new Response(null, { status: 400 })
  }
  const valid = await prisma.$transaction(async tx => {
    const active = await tx.session.findFirst({ where: { id, expires: { gt: new Date() } } })
    if (!active) return false
    const account = await tx.account.findUnique({
      where: { provider_providerAccountId: factorKey(active.userId) }
    })
    if (!account || account.scope !== browserLock) return false
    const factor = verifyFactor(account, code)
    if (!factor) return false
    const result = await tx.account.updateMany({
      where: unchanged(account), data: { access_token: sealFactor(active.userId, factor) }
    })
    if (!result.count) return false
    return active.sessionToken
  })
  if (!valid) return new Response(null, { status: 400 })
  await markBrowser(valid)
  limit.clear(id)
  return new Response(null, { status: 204 })
}
