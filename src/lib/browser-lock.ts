import { cookies, headers } from 'next/headers'
import { createHmac } from 'node:crypto'

export const browserLock = 'browser-lock'
const secure = process.env.NEXTAUTH_URL?.startsWith('https://') ?? false
const name = secure ? '__Host-mydiary-unlock' : 'mydiary-unlock'

async function proof(token: string) {
  const tab = (await headers()).get('x-mydiary-tab')
  if (!tab || !/^[a-f0-9]{64}$/.test(tab)) return null
  return createHmac('sha256', token).update('mydiary/tab/v2:' + tab).digest('base64url')
}

// Cookie 只存服务端签名，标签页随机值不写入 Cookie。保留最近 16 个标签页。
export async function markBrowser(token: string) {
  const signature = await proof(token)
  if (!signature) return
  const jar = await cookies()
  const previous = jar.get(name)?.value.split('.').filter(s => /^[\w-]{43}$/.test(s) && s !== signature) ?? []
  jar.set(name, [signature, ...previous.slice(0, 15)].join('.'),
    { httpOnly: true, secure, sameSite: 'lax', path: '/' })
}

export async function browserVerified(token: string) {
  const signature = await proof(token)
  return !!signature && !!(await cookies()).get(name)?.value.split('.').includes(signature)
}
