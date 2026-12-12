import { getUnlockedSession } from '@/lib/unlocked-session'
import bcrypt from 'bcryptjs'
import QRCode from 'qrcode'
import { browserLock, markBrowser } from '@/lib/browser-lock'
import { attemptLimit } from '@/lib/auth-limit'
import { prisma } from '@/lib/prisma'
import {
  factorKey, finishSetup, readFactor, renewCodes, sealFactor, startSetup, unchanged, verifyFactor
} from '@/lib/two-factor'

const limit = attemptLimit(10, 300_000)
const json = (data: object, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store' }
})
const fail = (error: string, status = 400) => json({ error }, status)
const unavailable = () => fail('无法读取验证器配置，请检查服务器密钥。', 503)

export async function GET() {
  const session = await getUnlockedSession()
  if (!session) return fail('请重新登录', 401)
  try {
    const account = await prisma.account.findUnique({
      where: { provider_providerAccountId: factorKey(session.user.id) }
    })
    const remaining = account ? readFactor(account).hashes.length : 0
    return json({ enabled: !!account, browserLock: account?.scope === browserLock,
      remaining, lastCodeLogin: !!account && !remaining && !!session.recoveryUntil })
  } catch {
    return unavailable()
  }
}

export async function POST(request: Request) {
  // 同源自定义请求头，拒绝跨站表单。
  if (request.headers.get('X-MyDiary') !== 'settings' ||
    !request.headers.get('content-type')?.startsWith('application/json') ||
    ['cross-site', 'same-site'].includes(request.headers.get('sec-fetch-site') ?? '')) {
    return fail('无效请求', 403)
  }
  const session = await getUnlockedSession()
  if (!session) return fail('请重新登录', 401)
  const userId = session.user.id
  const sessionId = session.sessionId
  if (!limit.take(userId)) return fail('操作过于频繁，请稍后再试', 429)
  const body = await request.json().catch(() => null)
  if (!body || typeof body.password !== 'string') return fail('请输入当前密码')
  const { action, password, code, ticket } = body
  const invalid = () => fail('密码或验证码不正确，或验证码已使用。请等待下一组动态码。')
  try {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    if (!user || !await bcrypt.compare(password, user.password)) return invalid()
    const key = factorKey(userId)
    const account = await prisma.account.findUnique({ where: { provider_providerAccountId: key } })
    if (!account && action === 'start') {
      const { uri, ...setup } = startSetup(userId, sessionId, user.email)
      return json({ ...setup, qr: await QRCode.toDataURL(uri, { width: 240, margin: 4 }) })
    }
    if (typeof code !== 'string' || code.length > 64) return invalid()
    let codes: string[] = []
    const otherSessions = { userId, id: { not: sessionId } }
    const sessionToken = await prisma.$transaction(async tx => {
      const current = await tx.session.findFirst({ where: { id: sessionId, userId, expires: { gt: new Date() } } })
      if (!current) {
        throw new Error('stale')
      }
      if (!account && action === 'enable' && typeof ticket === 'string' && ticket.length < 1024) {
        const result = finishSetup(userId, sessionId, ticket, code)
        if (!result) throw new Error('setup')
        codes = result.codes
        await tx.account.create({
          data: { ...key, userId, type: 'totp', access_token: result.credential }
        })
      } else if (account && ['disable', 'renew', 'revoke', 'lock', 'unlock'].includes(action)) {
        // 仅最后一个恢复码登录后的短时会话可以凭当前密码补领一次。
        const factor = readFactor(account)
        const lastCodeLogin = action === 'renew' && factor.hashes.length === 0 &&
          (session.recoveryUntil ?? 0) > Date.now()
        const verified = lastCodeLogin ? factor : verifyFactor(account, code)
        if (!verified) throw new Error('invalid')
        const where = unchanged(account)
        if (action === 'disable') {
          if (!(await tx.account.deleteMany({ where })).count) throw new Error('stale')
        } else {
          const result = action === 'renew' ? renewCodes(userId, verified) : null
          if (result) codes = result.codes
          const updated = await tx.account.updateMany({
            where, data: {
              scope: action === 'lock' ? browserLock : action === 'unlock' ? null : account.scope,
              access_token: result?.credential ?? sealFactor(userId, verified)
            }
          })
          if (!updated.count) throw new Error('stale')
        }
      } else {
        throw new Error('stale')
      }
      if (action !== 'lock' && action !== 'unlock') await tx.session.deleteMany({ where: otherSessions })
      return current.sessionToken
    })
    if (action === 'lock') await markBrowser(sessionToken)
    limit.clear(userId)
    return json({ codes })
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'invalid') return invalid()
      if (error.message === 'setup') return fail('验证码错误或二维码已过期，请重试或重新绑定。')
      if (error.message === 'stale') return fail('账户状态已变化，请刷新后重试', 409)
    }
    return unavailable()
  }
}
