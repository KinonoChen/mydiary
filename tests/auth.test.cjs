// node --require tsx/cjs --test tests/auth.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { resolve } = require('node:path')

process.env.DATABASE_URL = 'file:' + resolve(__dirname, '../prisma/prisma/dev.db').replaceAll('\\', '/')
const { attemptLimit } = require('../src/lib/auth-limit.ts')
const { prisma } = require('../src/lib/prisma.ts')
const { authOptions } = require('../src/lib/auth.ts')
const { POST } = require('../src/app/api/auth/register/route.ts')

test('限流按账号隔离，窗口过期和登录成功后恢复', () => {
  const limit = attemptLimit(2, 100)
  assert.ok(limit.take('a', 0))
  assert.ok(limit.take('a', 1))
  assert.equal(limit.take('a', 50), false)
  assert.ok(limit.take('b', 50))
  assert.ok(limit.take('a', 100))
  limit.clear('a')
  assert.ok(limit.take('a', 101))
})

test('未配置邀请码时拒绝注册，错误邀请码不能进入注册逻辑', async () => {
  const request = inviteCode => ({ json: async () => ({ inviteCode }) })
  delete process.env.REGISTRATION_INVITE_CODE
  assert.equal((await POST(request())).status, 503)
  process.env.REGISTRATION_INVITE_CODE = 'test-only'
  assert.equal((await POST(request('wrong'))).status, 403)
  assert.equal((await POST(request('test-only'))).status, 400)
})

test('邮箱不存在和密码错误返回相同结果，正确密码可登录，连续失败受限', async t => {
  const authorize = authOptions.providers[0].options.authorize
  const email = 'test@example.invalid'
  const user = { id: '1', email, password: bcrypt.hashSync('test-only', 4), accounts: [] }
  const lookup = t.mock.fn(async ({ where }) =>
    where.email === email ? user : null)
  const original = prisma.user.findUnique
  prisma.user.findUnique = lookup
  t.after(() => { prisma.user.findUnique = original })
  assert.equal(await authorize({ email: 'unknown@example.invalid', password: 'wrong' }), null)
  assert.equal(await authorize({ email, password: 'wrong' }), null)
  assert.equal((await authorize({ email, password: 'test-only' })).id, user.id)
  for (let i = 0; i < 8; i++) assert.equal(await authorize({ email, password: 'wrong' }), null)
  assert.equal(await authorize({ email, password: 'test-only' }), null)
  assert.equal(lookup.mock.callCount(), 11)
})
