import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from './prisma'
import bcrypt from 'bcryptjs'
import { createDefaultTagsForUser } from './user-tags'
import { attemptLimit } from './auth-limit'
import { randomUUID } from 'node:crypto'
import { browserLock, browserVerified, markBrowser } from './browser-lock'
import { consumeCode, factorKey, provider, readFactor } from './two-factor'

const maxAge = 365 * 24 * 3600
const expiry = () => new Date(Date.now() + maxAge * 1000)

const logins = attemptLimit(8, 5 * 60_000)
const total = attemptLimit(60, 60_000)
// 未注册邮箱也执行一次相同成本的密码比较。
const dummyHash = '$2b$12$bKEDOz/c9WfmKToeBmVWCu3vJz3rYPlTCy7TBE1KtMK5lNqjCzTy2'

declare module 'next-auth' {
  interface User {
    factorId?: string
    recoveryUntil?: number
  }
  interface Session {
    locked?: boolean
    sessionId: string
    recoveryUntil?: number
    user: {
      id: string
      email: string
      name: string
      image?: string
    }
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        code: { label: '验证码或恢复码', type: 'text' }
      },
      async authorize(credentials) {
        if (typeof credentials?.email !== 'string' || typeof credentials.password !== 'string'
          || !credentials.email || credentials.email.length > 320 || !credentials.password) {
          return null
        }
        const key = credentials.email.trim().toLowerCase()
        if (!total.take('login') || !logins.take(key)) return null

        // 查找用户
        const user = await prisma.user.findUnique({
          include: { accounts: { where: { provider } } },
          where: {
            email: credentials.email
          }
        })

        const valid = await bcrypt.compare(credentials.password, user?.password ?? dummyHash)
        if (!user || !valid) return null
        const account = user.accounts[0]
        let recoveryUntil: number | undefined
        if (account) {
          if (!credentials.code) throw new Error('MFA_REQUIRED')
          if (typeof credentials.code !== 'string' || credentials.code.length > 64 ||
            !await consumeCode(account, credentials.code)) return null
          if (credentials.code.replace(/[\s-]/g, '').length === 20 && readFactor(account).hashes.length === 1) {
            recoveryUntil = Date.now() + 5 * 60_000
          }
        }
        logins.clear(key)

        return {
          id: user.id,
          factorId: account?.id,
          recoveryUntil,
          email: user.email,
          name: user.username,
          image: user.avatar,
        }
      }
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge
  },
  pages: {
    signIn: '/auth/signin'
  },
  events: {
    async signOut({ token }) {
      if (typeof token?.sid === 'string') {
        await prisma.session.deleteMany({ where: { id: token.sid } })
      }
    }
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.recoveryUntil = user.recoveryUntil
        const login = await prisma.$transaction(async tx => {
          const factor = await tx.account.findUnique({
            where: { provider_providerAccountId: factorKey(user.id) }
          })
          if (factor?.id !== user.factorId) throw new Error('Authentication changed')
          await tx.session.deleteMany({ where: { userId: user.id, expires: { lte: new Date() } } })
          const record = await tx.session.create({
            data: { userId: user.id, sessionToken: randomUUID(), expires: expiry() }
          })
          return { record, lock: factor?.scope === browserLock }
        })
        token.sid = login.record.id
        if (login.lock) await markBrowser(login.record.sessionToken)
        
        // 当用户首次登录时，检查并创建默认标签
        await createDefaultTagsForUser(user.id)
      } else {
        if (typeof token.sid !== 'string' || typeof token.id !== 'string') throw new Error('Login required')
        const active = await prisma.session.findUnique({
          where: { id: token.sid },
          include: { user: { select: { accounts: { where: { provider }, select: { scope: true } } } } }
        })
        if (!active || active.userId !== token.id || active.expires.getTime() <= Date.now()) {
          throw new Error('Session revoked')
        }
        token.locked = active.user.accounts.some(a => a.scope === browserLock) &&
          !await browserVerified(active.sessionToken)
        if (!token.locked && active.expires.getTime() < expiry().getTime() - 86400000) {
          await prisma.session.update({ where: { id: active.id }, data: { expires: expiry() } })
        }
      }
      return token
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string
        session.sessionId = token.sid as string
        if (token.locked) {
          session.locked = true
          session.user = { id: '', name: '', email: '' }
          return session
        }
        if (typeof token.recoveryUntil === 'number' && token.recoveryUntil > Date.now()) {
          session.recoveryUntil = token.recoveryUntil
        }
      }
      return session
    }
  }
}
