import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { Secret, TOTP } from 'otpauth'
import type { Account } from '@prisma/client'
import { prisma } from './prisma'

// 一个用户仅关联一个验证器。access_token 存放带版本的加密凭据，不存明文。
export const provider = 'mydiary-totp'
export const factorKey = (userId: string) => ({ provider, providerAccountId: userId })

function key() {
  const value = process.env.TOTP_ENCRYPTION_KEY ?? ''
  if (!/^[0-9a-f]{64}$/i.test(value)) throw new Error('Invalid TOTP key')
  return Buffer.from(value, 'hex')
}

function seal(context: string, data: object) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  cipher.setAAD(Buffer.from(context))
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()])
  return 'v1.' + Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url')
}

function open(context: string, value: string) {
  if (!value.startsWith('v1.')) throw new Error('Invalid credential')
  const bytes = Buffer.from(value.slice(3), 'base64url')
  const decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12))
  decipher.setAAD(Buffer.from(context))
  decipher.setAuthTag(bytes.subarray(12, 28))
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString())
}

export function startSetup(userId: string, sessionId: string, email: string) {
  const secret = new Secret({ size: 20 })
  const uri = new TOTP({ issuer: 'MyDiary', label: email, secret, digits: 6, period: 30 }).toString()
  const ticket = seal('setup:' + userId + ':' + sessionId, {
    seed: secret.base32, expires: Date.now() + 600_000
  })
  return { uri, ticket, seed: secret.base32 }
}

type Factor = { seed: string; last: number; hashes: string[] }
const digest = (code: string) => createHash('sha256').update(code).digest('hex')
const normalize = (code: string) => code.replace(/[\s-]/g, '').toUpperCase()

function step(seed: string, code: string) {
  if (!/^\d{6}$/.test(code)) return -1
  const timestamp = Date.now()
  const delta = new TOTP({ secret: Secret.fromBase32(seed), digits: 6, period: 30 })
    .validate({ token: code, timestamp, window: 1 })
  return delta === null ? -1 : Math.floor(timestamp / 30000) + delta
}

function withRecovery(userId: string, seed: string, last: number) {
  const codes = Array.from({ length: 10 }, () =>
    randomBytes(10).toString('hex').toUpperCase().match(/.{4}/g)!.join('-'))
  const hashes = codes.map(code => digest(normalize(code)))
  return { codes, credential: seal('factor:' + userId, { seed, last, hashes }) }
}

export function finishSetup(userId: string, sessionId: string, ticket: string, code: string) {
  let setup: { seed: string; expires: number }
  try {
    setup = open('setup:' + userId + ':' + sessionId, ticket)
  } catch {
    return null
  }
  if (setup.expires <= Date.now()) return null
  const last = step(setup.seed, normalize(code))
  return last === -1 ? null : withRecovery(userId, setup.seed, last)
}

export function readFactor(account: Account): Factor {
  return open('factor:' + account.userId, account.access_token ?? '')
}

export function verifyFactor(account: Account, raw: string) {
  const factor = readFactor(account)
  const code = normalize(raw)
  if (/^[0-9A-F]{20}$/.test(code)) {
    const index = factor.hashes.indexOf(digest(code))
    if (index < 0) return null
    factor.hashes.splice(index, 1)
  } else {
    const last = step(factor.seed, code)
    if (last <= factor.last) return null
    factor.last = last
  }
  return factor
}

export function renewCodes(userId: string, factor: Factor) {
  return withRecovery(userId, factor.seed, factor.last)
}

// 比较并交换，避免同时收到两次请求时重复使用验证码或恢复码。
export function unchanged(account: Account) {
  return { id: account.id, userId: account.userId, access_token: account.access_token }
}

export function sealFactor(userId: string, factor: Factor) {
  return seal('factor:' + userId, factor)
}

export async function consumeCode(account: Account, code: string) {
  const factor = verifyFactor(account, code)
  if (!factor) return false
  const result = await prisma.account.updateMany({
    where: unchanged(account),
    data: { access_token: sealFactor(account.userId, factor) }
  })
  return result.count === 1
}
