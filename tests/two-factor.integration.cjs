// Run after next build with: node tests/two-factor.integration.cjs
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const crypto = require('node:crypto')
const { TOTP, Secret } = require('otpauth')
const { request } = require('playwright')

async function run() {
  // Bootstrap the same empty database as a fresh clone, never a developer's database.
  const dir = process.argv[2]
  const db = path.join(dir, 'dev.db')
  assert.equal(fs.existsSync(db), false)
  require('../scripts/init-db.cjs').initDatabase(db)
  const password = crypto.randomUUID()
  const email = crypto.randomUUID() + '@example.invalid'
  const server = http.createServer()
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const baseURL = 'http://127.0.0.1:' + server.address().port
  const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 })
  Object.assign(process.env, {
    DIARY_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    DIARY_RECOVERY_PUBLIC_KEY: keys.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    NODE_ENV: 'production', NEXTAUTH_URL: baseURL, NEXTAUTH_SECRET: crypto.randomUUID(),
    TOTP_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    NEXT_TELEMETRY_DISABLED: '1', DATABASE_URL: 'file:' + db.replaceAll('\\', '/')
  })
  const app = require('next')({ dev: false, hostname: '127.0.0.1', port: server.address().port })
  const { PrismaClient } = require('@prisma/client')
  const prisma = new PrismaClient()
  const clients = []
  async function client(storageState) {
    const ctx = await request.newContext({ baseURL, storageState })
    clients.push(ctx)
    return ctx
  }
  async function auth(ctx, code = '', logout = false) {
    const { csrfToken } = await (await ctx.get('/api/auth/csrf')).json()
    const response = await ctx.post('/api/auth/' + (logout ? 'signout' : 'callback/credentials'), {
      form: { email, password, code, csrfToken, json: 'true', callbackUrl: baseURL }
    })
    const data = await response.json()
    return new URL(data.url, baseURL).searchParams.get('error')
  }
  const endpoint = '/api/security/two-factor'
  const action = (ctx, action, code, ticket) => ctx.post(endpoint, {
    headers: { 'X-MyDiary': 'settings' }, data: { action, password, code, ticket }
  })
  try {
    await app.prepare()
    server.on('request', app.getRequestHandler())
    const rows = await prisma.$queryRawUnsafe('PRAGMA database_list')
    assert.equal(path.resolve(rows[0].file), db)
    assert.equal(await prisma.user.count(), 0)
    assert.equal(await prisma.diary.count(), 0)
    assert.equal(await prisma.diaryAnnotation.count(), 0)
    console.log('PASS empty database initialized from committed migrations')
    const user = await prisma.user.create({ data: {
      email, username: crypto.randomUUID(), password: require('bcryptjs').hashSync(password, 6)
    } })
    const owner = await client(), old = await client()
    assert.equal((await owner.get(endpoint)).status(), 401)
    const loginHtml = await (await owner.get('/auth/signin')).text()
    for (const [file, size] of [['icon1.png', 64], ['apple-icon.png', 180]]) {
      const link = loginHtml.match(/<link\b[^>]*>/g).find(tag => tag.includes('href="/' + file + '?'))
      assert.ok(link, 'Missing versioned icon: ' + file)
      assert.ok(link.includes(file === 'apple-icon.png' ? 'rel="apple-touch-icon"' : 'rel="icon"'))
      const paths = [link.match(/href="([^"]+)"/)[1]]
      if (file === 'apple-icon.png') paths.push('/apple-touch-icon.png', '/apple-touch-icon-precomposed.png')
      for (const path of paths) {
        const icon = await owner.get(path, { maxRedirects: 0 })
        assert.equal(icon.status(), 200, path)
        assert.match(icon.headers()['content-type'], /^image\/png/)
        const png = await icon.body()
        assert.equal(png.readUInt32BE(16), size)
        assert.equal(png.readUInt32BE(20), size)
      }
    }
    console.log('PASS versioned PNG favicon and Apple touch icons without login')
    assert.equal(await auth(owner), null)
    assert.equal(await auth(old), null)
    const content = '测试🌙\nLiteral [a+b] <span> & text'
    const api = '/api/diaries'
    const past = new Date()
    past.setUTCFullYear(past.getUTCFullYear() - 4)
    const other = await prisma.user.create({ data: {
      email: crypto.randomUUID() + '@example.invalid', username: crypto.randomUUID(), password: user.password,
      diaries: { create: { title: 'Other', content: 'Other', tags: '[]', createdAt: past } }
    } })
    const random = api + '/random'
    assert.equal((await (await client()).get(random)).status(), 401)
    assert.deepEqual(await (await owner.get(random)).json(), { id: null })
    const created = await owner.post(api, { data: { title: 'Sample', content, tags: ['check'] } })
    assert.equal(created.status(), 201)
    const diary = await created.json()
    const only = await owner.get(random)
    assert.match(only.headers()['cache-control'], /no-store/)
    assert.deepEqual(await only.json(), { id: diary.id })
    const anotherPage = async id => (await owner.get(random + '?exclude=' + encodeURIComponent(id))).json()
    assert.deepEqual(await anotherPage(diary.id), { id: null })
    const detail = api + '/' + diary.id
    assert.equal((await owner.get(detail + '?timezone=Unknown')).status(), 400)
    assert.deepEqual((await (await owner.get(detail + '?timezone=UTC')).json()).adjacent, { previous: null, next: null })
    await checkAdjacentDays(prisma, owner, user.id)
    assert.equal(diary.content, content)
    const dbEntry = () => prisma.diary.findUnique({ where: { id: diary.id } })
    const raw = await dbEntry()
    assert.ok(raw.content.startsWith('mydiary:enc:v1:') && !raw.content.includes(content))
    const { decryptContent, decryptTitle } = await import('../src/lib/diary-crypto.mjs')
    assert.ok(raw.title.startsWith('mydiary:enc:title:v1:'))
    assert.equal(diary.title, 'Sample')
    assert.equal(decryptTitle(user.id, diary.id, raw.title, keys.privateKey), 'Sample')
    assert.throws(() => decryptTitle(user.id, diary.id, raw.content))
    assert.throws(() => decryptContent(user.id, diary.id, raw.title))
    assert.equal(decryptContent(user.id, diary.id, raw.content, keys.privateKey), content)
    assert.throws(() => decryptContent('other', diary.id, raw.content))
    assert.throws(() => decryptContent(user.id, 'wrong-id', raw.content))
    assert.throws(() => decryptContent(user.id, diary.id, raw.content.slice(0, -4)))
    const legacy = await prisma.diary.create({ data: {
      title: 'Legacy', content: 'old [a+b]', tags: '[]', userId: user.id
    } })
    assert.deepEqual(await anotherPage(diary.id), { id: legacy.id })
    assert.deepEqual(await anotherPage(legacy.id), { id: diary.id })
    console.log('PASS random diary account isolation, empty, single, current exclusion and ID-only response')
    const list = await (await owner.get(api + '?search=%5Ba%2Bb%5D&limit=1')).json()
    assert.equal(list.pagination.total, 2)
    assert.equal(list.data.length, 1)
    const byTitle = await (await owner.get(api + '?search=sample')).json()
    assert.equal(byTitle.data[0].title, 'Sample')
    for (const [sortOrder, first] of [['asc', 'Legacy'], ['desc', 'Sample']]) {
      const sorted = await (await owner.post(api + '/search', { data: { sortBy: 'title', sortOrder, limit: 1 } })).json()
      assert.equal(sorted.data[0].title, first)
      assert.equal(sorted.pagination.total, 2)
    }
    const advanced = await (await owner.post(api + '/search', { data: { query: '[a+b]', tags: ['check'] } })).json()
    assert.equal(advanced.data[0].content, content)
    const quick = await (await owner.get(api + '/search?q=Literal')).json()
    assert.equal(quick.data[0].preview, content)
    const stats = await (await owner.get(api + '/stats')).json()
    assert.equal(stats.totalWords, content.length + legacy.content.length)
    const month = raw.createdAt.toISOString().slice(0, 7)
    const calendar = api + '/calendar?timezone=UTC&month=' + month
    assert.equal((await (await client()).get(calendar)).status(), 401)
    assert.equal((await owner.get(api + '/calendar?timezone=UTC&month=2026-13')).status(), 400)
    assert.equal((await owner.get(api + '/calendar?timezone=Unknown&month=' + month)).status(), 400)
    const monthResponse = await owner.get(calendar)
    assert.equal(monthResponse.status(), 200)
    assert.match(monthResponse.headers()['cache-control'], /no-store/)
    const days = await monthResponse.json()
    const entries = days[raw.createdAt.toISOString().slice(0, 10)]
    assert.deepEqual(entries.find(row => row.id === diary.id), { id: diary.id, title: 'Sample' })
    console.log('PASS calendar session, input validation, encrypted title and minimal fields')
    const memories = api + '/on-this-day?timezone=UTC'
    assert.equal((await (await client()).get(memories)).status(), 401)
    assert.equal((await owner.get(api + '/on-this-day?timezone=Unknown')).status(), 400)
    assert.deepEqual(await (await owner.get(memories)).json(), [])
    const previous = await (await owner.post(api, { data: {
      title: 'Old entry', content: '🌙'.repeat(125) + 'private ending', createdAt: past.toISOString()
    } })).json()
    const memoryResponse = await owner.get(memories)
    assert.equal(memoryResponse.status(), 200)
    assert.match(memoryResponse.headers()['cache-control'], /no-store/)
    assert.deepEqual(await memoryResponse.json(), [{
      id: previous.id, date: past.toISOString().slice(0, 10), anniversaryYear: past.getUTCFullYear(),
      title: 'Old entry', preview: '🌙'.repeat(120) + '…'
    }])
    const notes = api + '/' + previous.id + '/annotations'
    assert.equal((await (await client()).get(notes)).status(), 401)
    if (!(await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE name='diary_annotations'`).length) {
      assert.equal((await owner.get(notes)).status(), 503)
      assert.equal((await owner.get(api + '/batch')).status(), 200)
    }
    const sql = fs.readFileSync(path.resolve(__dirname,
      '../prisma/migrations/20261213000000_diary_annotations/migration.sql'), 'utf8')
    for (const statement of sql.split(';')) if (statement.trim()) await prisma.$executeRawUnsafe(statement)
    const foreign = await prisma.diary.findFirstOrThrow({ where: { userId: other.id } })
    const foreignNotes = api + '/' + foreign.id + '/annotations'
    assert.equal((await owner.get(foreignNotes)).status(), 404)
    assert.equal((await owner.post(foreignNotes, { data: { content } })).status(), 404)
    assert.equal((await owner.post(notes, { data: { content: '  \n' } })).status(), 400)
    const original = await prisma.diary.findUniqueOrThrow({ where: { id: previous.id } })
    const message = '后来的一天🌙\n我终于明白了。'
    const first = await (await owner.post(notes, { data: { content: message, createdAt: past } })).json()
    assert.ok(new Date(first.createdAt) > past)
    const second = await (await owner.post(notes, { data: { content: 'another note' } })).json()
    const encrypted = await prisma.diaryAnnotation.findUniqueOrThrow({ where: { id: first.id } })
    assert.ok(encrypted.content.startsWith('mydiary:enc:annotation:v1:') && !encrypted.content.includes('后来'))
    const { decryptAnnotation } = await import('../src/lib/diary-crypto.mjs')
    assert.equal(decryptAnnotation(user.id, previous.id, first.id, encrypted.content, keys.privateKey), message)
    assert.throws(() => decryptAnnotation(user.id, diary.id, first.id, encrypted.content))
    assert.throws(() => decryptAnnotation(user.id, previous.id, second.id, encrypted.content))
    assert.throws(() => decryptAnnotation(user.id, previous.id, first.id, message))
    const updated = await (await owner.put(notes, { data: { ...first, content: 'modified' } })).json()
    assert.equal(updated.createdAt, first.createdAt)
    assert.notEqual(updated.updatedAt, first.updatedAt)
    assert.equal((await owner.put(notes, { data: first })).status(), 409)
    assert.equal((await owner.delete(notes, { data: first })).status(), 409)
    assert.equal((await owner.delete(api + '/' + diary.id + '/annotations', { data: updated })).status(), 404)
    const loaded = await owner.get(notes)
    assert.match(loaded.headers()['cache-control'], /no-store/)
    assert.deepEqual(await loaded.json(), [updated, second])
    const all = await (await owner.get(api + '/batch')).json()
    assert.deepEqual(all.data.find(row => row.id === previous.id).annotations, [updated, second])
    const selected = await (await owner.post(api + '/batch', { data: { action: 'export', diaryIds: [previous.id] } })).json()
    assert.deepEqual(selected.data[0].annotations, [updated, second])
    assert.ok((await (await owner.get(api + '/batch?format=csv')).text()).includes('another note'))
    assert.equal((await owner.delete(notes, { data: updated })).status(), 204)
    assert.deepEqual(await (await owner.get(notes)).json(), [second])
    assert.deepEqual(await prisma.diary.findUnique({ where: { id: previous.id } }), original)
    await prisma.user.delete({ where: { id: other.id } })
    assert.equal((await owner.delete(api + '/' + previous.id)).status(), 200)
    assert.equal(await prisma.diaryAnnotation.count({ where: { diaryId: previous.id } }), 0)
    console.log('PASS encrypted annotations, ownership, timestamps, stale edits, recovery, exports and cascade')
    console.log('PASS on-this-day session, timezone, account isolation, encrypted preview and no-store')
    const counts = await (await owner.get('/api/security/diaries')).json()
    assert.deepEqual(counts, { total: 2, encrypted: 1 })
    const changed = content + ' edited'
    const edit = await owner.put(api + '/' + diary.id, { data: { title: 'New', content: changed } })
    assert.equal(edit.status(), 200)
    assert.equal((await edit.json()).title, 'New')
    assert.ok((await dbEntry()).title.startsWith('mydiary:enc:title:v1:'))
    assert.equal((await (await owner.get(api + '/' + diary.id)).json()).title, 'New')
    assert.notEqual(raw.content, (await dbEntry()).content)
    assert.equal((await (await owner.get(api + '/' + diary.id)).json()).content, changed)
    for (const headers of [
      { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' },
      { 'user-agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/125 Mobile Safari/537.36' },
      { 'sec-ch-ua-mobile': '?1' }
    ]) {
      for (const format of ['csv', 'json']) {
        assert.equal((await owner.get(api + '/batch?format=' + format, { headers })).status(), 403)
      }
      assert.equal((await owner.post(api + '/batch', {
        headers, data: { action: 'export', diaryIds: [diary.id] }
      })).status(), 403)
    }
    console.log('PASS mobile JSON, CSV and selected diary exports denied')
    const exported = await (await owner.get(api + '/batch')).json()
    assert.equal(exported.data.find(row => row.id === diary.id).title, 'New')
    assert.equal(exported.data.find(row => row.id === diary.id).content, changed)
    const batch = await (await owner.post(api + '/batch', { data: { action: 'export', diaryIds: [diary.id] } })).json()
    assert.equal(batch.data[0].content, changed)
    assert.equal(batch.data[0].title, 'New')
    assert.ok((await (await owner.get(api + '/batch?format=csv')).text()).includes(changed))
    console.log('PASS encrypted CRUD, mixed search, offline key, integrity, statistics and exports')
    assert.equal((await owner.post(endpoint, { data: { action: 'start', password } })).status(), 403)
    const setup = await (await action(owner, 'start')).json()
    assert.ok(setup.qr?.startsWith('data:image/png;base64,'))
    const otp = new TOTP({ secret: Secret.fromBase32(setup.seed) })
    const code = otp.generate()
    assert.equal((await action(old, 'enable', code, setup.ticket)).status(), 400)
    const { codes } = await (await action(owner, 'enable', code, setup.ticket)).json()
    assert.equal(new Set(codes).size, 10)
    const record = await prisma.account.findFirst({ where: { userId: user.id } })
    assert.ok(!record.access_token.includes(setup.seed) && !record.access_token.includes(codes[0]))
    assert.equal((await old.get('/api/diaries')).status(), 401)
    console.log('PASS setup, ticket binding, encrypted storage, previous session revoked')
    const state = await owner.storageState()
    assert.ok(state.cookies.some(c => c.name.endsWith('session-token') && c.expires > Date.now()/1000 + 300*86400))
    const restored = await client(state)
    assert.equal((await restored.get(endpoint)).status(), 200)
    await auth(owner, '', true)
    assert.equal((await restored.get(endpoint)).status(), 401)
    const a = await client(), b = await client()
    assert.equal(await auth(a), 'MFA_REQUIRED')
    assert.equal((await a.get('/api/diaries')).status(), 401)
    assert.equal(await auth(a, code), 'CredentialsSignin')
    assert.equal(await auth(a, 'bad-code'), 'CredentialsSignin')
    const next = otp.generate({ timestamp: Date.now() + 30000 })
    const outcomes = await Promise.all([auth(a, next), auth(b, next)])
    assert.equal(outcomes.filter(x => x === null).length, 1)
    const active = outcomes[0] === null ? a : b
    assert.equal((await active.get('/api/diaries')).status(), 200)
    console.log('PASS persistence, logout, password-only denial, concurrent OTP replay protection')
    const recovered = await client()
    assert.equal(await auth(recovered, codes[0]), null)
    assert.equal(await auth(await client(), codes[0]), 'CredentialsSignin')
    assert.equal((await (await recovered.get(endpoint)).json()).remaining, 9)
    const renewed = await (await action(recovered, 'renew', codes[1])).json()
    assert.equal(renewed.codes.length, 10)
    assert.equal((await active.get(endpoint)).status(), 401)
    assert.equal(await auth(await client(), codes[2]), 'CredentialsSignin')
    let last
    for (const value of renewed.codes) {
      last = await client()
      assert.equal(await auth(last, value), null)
    }
    assert.equal((await action(recovered, 'renew', '')).status(), 400)
    const replacement = await (await action(last, 'renew', '')).json()
    assert.equal(replacement.codes.length, 10)
    assert.equal((await action(last, 'renew', '')).status(), 400)
    assert.equal((await action(last, 'disable', replacement.codes[0])).status(), 200)
    assert.equal(await auth(await client()), null)
    console.log('PASS recovery, replay denial, rotation, disable and login')
    if (process.env.TEST_EDGE === '1') {
      const browser = await require('playwright').chromium.launch({ channel: 'msedge', headless: true })
      try {
        async function login() {
          const page = await (await browser.newContext({ baseURL })).newPage()
          page.setDefaultTimeout(12000)
          await page.goto(baseURL + '/auth/signin')
          await page.waitForLoadState('networkidle')
          await page.locator('#email').fill(email)
          await page.locator('#password').fill(password)
          await page.locator('button[type=submit]').click()
          return page
        }
        const page = await login()
        await page.waitForURL('**/dashboard')
        await require('./ui-regression.cjs')(page, prisma, user.id, diary.id)
        await page.goto(baseURL + '/settings')
        await page.getByRole('button', { name: '绑定 Google Authenticator' }).click()
        await page.getByLabel('当前密码').fill(password)
        await page.getByRole('button', { name: '绑定 Google Authenticator' }).click()
        const qr = page.getByAltText('验证器绑定二维码')
        await qr.waitFor()
        assert.ok(await qr.evaluate(img => img.naturalWidth > 0))
        const seed = await page.locator('details code').textContent()
        const generator = new TOTP({ secret: Secret.fromBase32(seed) })
        await page.getByLabel('6 位动态码').fill(generator.generate())
        await page.getByRole('button', { name: '确认开启' }).click()
        const href = await page.getByText('下载恢复码').getAttribute('href')
        const backups = decodeURIComponent(href.split(',')[1]).split('\n')
        await page.getByRole('button', { name: '我已保存' }).click()
        const toggle = page.getByRole('switch')
        assert.equal(await toggle.getAttribute('aria-checked'), 'false')
        await toggle.click()
        await page.getByLabel('当前密码').fill(password)
        await page.getByLabel('新的动态码或未使用的恢复码').fill(backups[0])
        await page.getByRole('button', { name: '开启标签页锁' }).click()
        await page.getByText('已开启标签页锁。').waitFor()
        assert.equal(await toggle.getAttribute('aria-checked'), 'true')
        await page.reload()
        await toggle.waitFor()
        const browserState = await page.context().storageState()
        const proof = browserState.cookies.find(c => c.name === 'mydiary-unlock')
        assert.ok(proof && proof.expires === -1 && proof.httpOnly)
        const restart = page.context()
        const probe = p => p.evaluate(async () => (await fetch('/api/diaries')).status)
        assert.equal(await probe(page), 200)
        const another = await restart.newPage()
        await another.goto(baseURL + '/settings')
        await another.getByText('解锁 MyDiary').waitFor()
        assert.equal(await probe(another), 401)
        assert.equal(await probe(page), 200)
        await page.close()
        const locked = await restart.newPage()
        locked.setDefaultTimeout(10000)
        await locked.goto(baseURL + '/diary')
        await locked.getByText('解锁 MyDiary').waitFor()
        assert.equal((await restart.request.post('/api/diaries/timeline', { data: { query: '' } })).status(), 401)
        assert.equal((await restart.request.get(memories)).status(), 401)
        assert.equal((await restart.request.get(random)).status(), 401)
        assert.equal((await restart.request.get(api + '/' + diary.id + '/annotations')).status(), 401)
        assert.equal((await restart.request.post(api + '/' + diary.id + '/annotations', { data: { content } })).status(), 401)
        for (const path of ['/api/diaries', '/api/diaries/search', '/api/diaries/calendar?month=2023-12&timezone=UTC', '/api/diaries/batch', '/api/security/diaries', '/api/tags', endpoint]) {
          assert.equal((await restart.request.get(path)).status(), 401)
        }
        await locked.locator('input[name=code]').fill('bad')
        assert.equal((await restart.request.post('/api/security/unlock', {
          headers: { 'X-MyDiary': 'unlock' }, data: { code: 'bad' }
        })).status(), 400)
        await locked.locator('input[name=code]').fill(generator.generate({ timestamp: Date.now() + 30000 }))
        await locked.getByRole('button', { name: '解锁', exact: true }).click()
        await locked.getByText('解锁 MyDiary').waitFor({ state: 'hidden' })
        assert.equal(await probe(locked), 200)
        await locked.reload()
        await locked.waitForLoadState('networkidle')
        assert.equal(await probe(locked), 200)
        assert.equal(await probe(another), 401)
        await locked.close()
        const reopened = await restart.newPage()
        await reopened.goto(baseURL + '/diary')
        await reopened.getByText('解锁 MyDiary').waitFor()
        assert.equal(await probe(reopened), 401)
        console.log('PASS tab isolation, close and reopen, refresh, API lock, TOTP-only unlock')
        const second = await login()
        await second.getByRole('button', { name: '使用恢复码' }).click()
        await second.locator('#code').fill(backups[1])
        await second.getByRole('button', { name: '验证并登录' }).click()
        await second.waitForURL('**/settings')
        await second.getByRole('switch').waitFor()
        await second.getByRole('switch').click()
        await second.getByLabel('当前密码').fill(password)
        await second.getByLabel('新的动态码或未使用的恢复码').fill(backups[2])
        await second.getByRole('button', { name: '关闭标签页锁' }).click()
        await second.getByText('已关闭标签页锁。').waitFor()
        await second.context().clearCookies({ name: 'mydiary-unlock' })
        assert.equal((await second.context().request.get('/api/diaries')).status(), 200)
        console.log('PASS browser setup and two-step login')
      } finally {
        await browser.close()
      }
    }
  } finally {
    for (const ctx of clients) await ctx.dispose()
    server.close()
    await app.close()
    await prisma.$disconnect()
  }
}
async function checkAdjacentDays(prisma, owner, userId) {
  // 洛杉矶 3 月 10 日只有 23 小时。次日 UTC 06:59 仍是当地 10 日。
  const times = [
    '2024-03-08T08:00Z', '2024-03-09T07:59Z', '2024-03-10T08:00Z',
    ...Array(13).fill('2024-03-11T06:59Z'), '2024-03-12T07:00Z', '2024-03-12T07:01Z',
  ]
  const rows = times.map(time => ({
    id: crypto.randomUUID(), userId, title: 'day', content: 'test', tags: '[]', createdAt: new Date(time)
  }))
  await prisma.diary.createMany({ data: rows })
  const adjacent = async (i, zone) => {
    const res = await owner.get('/api/diaries/' + rows[i].id + '?timezone=' + encodeURIComponent(zone))
    assert.equal(res.status(), 200)
    return (await res.json()).adjacent
  }
  assert.deepEqual(await adjacent(2, 'America/Los_Angeles'), {
    previous: { id: rows[1].id, date: '2024-03-08' },
    next: { id: rows[16].id, date: '2024-03-12' },
  })
  assert.deepEqual((await adjacent(2, 'UTC')).previous, { id: rows[1].id, date: '2024-03-09' })
  assert.equal((await adjacent(2, 'UTC')).next.date, '2024-03-11')
  await prisma.diary.deleteMany({ where: { userId, id: { in: rows.map(row => row.id) } } })
  console.log('PASS adjacent days, skipped gaps, multiple entries per day, timezone and DST')
}

if (process.argv[2]) {
  run().then(() => process.exit(0), error => { console.error(error); process.exit(1) })
} else {
  // Windows releases Next.js Prisma handles after the child process exits.
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'mydiary-test-'))
  try {
    const result = require('node:child_process').spawnSync(process.execPath, [__filename, dir], {
      stdio: 'inherit', timeout: 90000, windowsHide: true
    })
    process.exitCode = result.status ?? 1
  } finally {
    fs.rmSync(path.join(dir, 'dev.db'), { force: true })
    fs.rmdirSync(dir)
  }
}
