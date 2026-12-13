const assert = require('node:assert/strict')

async function checkDatePicker(page, selector) {
  const trigger = page.locator(selector)
  const dialog = page.getByRole('dialog', { name: '选择记录日期' })
  await trigger.click()
  for (const width of [320, 360, 390, 430, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 })
    await page.waitForFunction((width) => {
      const picker = document.querySelector('dialog[open]')
      if (!picker || picker.matches(':modal') !== (width < 640)) return false
      const rect = picker.getBoundingClientRect()
      return rect.width > 0 && rect.left >= 0 && rect.right <= width && document.documentElement.scrollWidth <= width
    }, width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await dialog.getByLabel('上一月').click()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
}

// Only called by the integration harness, which uses a disposable copy of dev.db.
module.exports = async function checkUI(page, prisma, userId, diaryId) {
  await prisma.diary.createMany({ data: Array.from({ length: 65 }, (_, i) => ({
    userId, title: 'Demo-' + i, content: 'find-demo ' + (i === 64 ? 'oldest-needle' : ''),
    tags: '[]', createdAt: new Date(Date.UTC(2024, 11, 20 - i * 6)),
  })) })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/settings')
  await page.locator('header').getByText('已加密 1/67').waitFor()
  await page.getByText('已加密 1 / 67 篇').waitFor()
  const download = page.getByRole('button', { name: /导出全部日记/ })
  assert.equal(await download.count(), 0)
  await page.setViewportSize({ width: 1280, height: 844 })
  await download.waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await download.waitFor({ state: 'detached' })
  console.log('PASS export control only visible in desktop layout')
  await page.evaluate(() => window.scrollTo(0, 400))
  await page.waitForTimeout(450)
  assert.equal((await page.locator('header').first().boundingBox()).y, 0)
  const theme = page.locator('header button[aria-label*="模式"]')
  const beforeThemeLabel = await theme.getAttribute('aria-label')
  await theme.click()
  const afterThemeLabel = await theme.getAttribute('aria-label')
  assert.notEqual(afterThemeLabel, beforeThemeLabel)
  await page.reload()
  assert.equal(await theme.getAttribute('aria-label'), afterThemeLabel)
  await theme.click()
  assert.equal(await theme.getAttribute('aria-label'), beforeThemeLabel)
  await page.locator('nav[aria-label="移动端底部导航"] a[href="/tags"]').waitFor()
  console.log('PASS mobile encryption status, sticky header and theme persistence')

  await page.goto('/search')
  await page.locator('#search').fill('find-demo')
  await page.locator('#search').press('Enter')
  await page.getByText('找到 65 条相关日记').waitFor()
  await page.waitForTimeout(600)
  assert.equal(await page.locator('main article').count(), 10)
  for (let n = 2; n <= 7; n++) {
    const response = page.waitForResponse(r => r.url().endsWith('/api/diaries/search') &&
      r.request().method() === 'POST' && r.request().postDataJSON().page === n)
    await page.getByRole('button', { name: '下一页' }).click()
    assert.equal((await response).status(), 200)
    await page.getByText('Demo-' + (n - 1) * 10, { exact: true }).waitFor()
    await page.getByText(n + ' / 7', { exact: true }).waitFor()
  }
  assert.equal(await page.locator('main article').count(), 5)
  await page.locator('#search').fill('oldest-needle')
  await page.getByText('找到 1 条相关日记').waitFor()
  await page.getByText('Demo-64', { exact: true }).waitFor()
  console.log('PASS search debounce, all seven pages, reset after filter change')

  await page.goto('/timeline')
  const select = page.getByLabel('跳转到月份')
  await select.selectOption('2023-12')
  await page.getByText('Demo-64', { exact: true }).waitFor()
  await page.getByLabel('在时间主线中搜索').click()
  const search = page.getByLabel('搜索时间主线')
  const rect = await search.boundingBox()
  assert.ok(rect.x >= 0 && rect.x + rect.width <= 390)
  await search.fill('oldest-needle')
  await page.getByText('共 1 篇日记', { exact: true }).waitFor()
  await page.getByLabel('在时间主线中搜索').click()
  await search.waitFor({ state: 'hidden' })
  await page.getByLabel('在时间主线中搜索').click()
  assert.equal(await search.inputValue(), 'oldest-needle')
  await search.press('Escape')
  await search.waitFor({ state: 'hidden' })
  await page.getByText('Demo-64', { exact: true }).waitFor()
  await page.getByRole('button', { name: '清除筛选' }).click()
  await page.getByText('共 67 篇日记', { exact: true }).waitFor()
  console.log('PASS historical month jump, mobile search geometry and full timeline search')

  const dialogs = []
  let accept = false
  const answer = async dialog => {
    dialogs.push(dialog.type())
    if (accept) await dialog.accept()
    else await dialog.dismiss()
  }
  page.on('dialog', answer)
  try {
    await page.getByLabel('写新日记', { exact: true }).last().click()
    await checkDatePicker(page, '#date')
    const content = page.locator('#content')
    const canUnload = () => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
    assert.equal(await canUnload(), true)
    await content.fill('unsaved')
    assert.equal(await canUnload(), false)
    await content.fill('')
    assert.equal(await canUnload(), true)
    await content.fill('unsaved')
    await page.locator('nav[aria-label="移动端底部导航"] a[href="/diary"]').click()
    assert.deepEqual(dialogs, ['confirm'])
    assert.equal(await content.inputValue(), 'unsaved')
    await page.evaluate(() => history.back())
    await page.waitForTimeout(400)
    assert.equal(dialogs.length, 2)
    assert.equal(new URL(page.url()).pathname, '/diary/new')
    assert.equal(await content.inputValue(), 'unsaved')
    await page.getByRole('button', { name: '取消', exact: true }).click()
    assert.equal(dialogs.length, 3)
    await page.locator('#title').fill('UI test')
    await page.getByRole('button', { name: '发布日记', exact: true }).click()
    await page.waitForURL('**/diary')
    assert.equal(dialogs.length, 3)
    await page.goto('/diary/edit/' + diaryId)
    await checkDatePicker(page, '#edit-date')
    await page.locator('#title').fill('Changed')
    await page.getByLabel('安全与设置').click()
    assert.equal(dialogs.length, 4)
    assert.equal(await page.locator('#title').inputValue(), 'Changed')
    accept = true
    await page.getByLabel('安全与设置').click()
    await page.waitForURL('**/settings')
    assert.deepEqual(dialogs, Array(5).fill('confirm'))
    accept = false
    await page.setViewportSize({ width: 1280, height: 844 })
    await page.locator('header').getByLabel('写新日记').click()
    await content.fill('keep this entry')
    await page.locator('header').getByLabel('退出登录').click()
    assert.deepEqual(dialogs, Array(6).fill('confirm'))
    assert.equal(await content.inputValue(), 'keep this entry')
    assert.equal((await page.request.get('/api/security/diaries')).status(), 200)
    await content.fill('')
    console.log('PASS unsaved new/edit, back, cancel, accept and successful save')
  } finally {
    page.off('dialog', answer)
  }

  await page.goto('/diary')
  const header = page.locator('header')
  await header.getByText('已加密 2/68').waitFor()
  page.once('dialog', dialog => dialog.accept())
  await page.locator('article').filter({ hasText: 'UI test' }).getByRole('button', { name: '删除' }).click()
  await header.getByText('已加密 1/67').waitFor()
  console.log('PASS desktop write, canceled logout, responsive date pickers and live encryption status')

  await checkCalendar(page, prisma, userId)
}

async function checkCalendar(page, prisma, userId) {
  const timezone = 'America/Los_Angeles'
  await page.evaluate(zone => {
    localStorage.setItem('timezone_auto_detect', 'false')
    localStorage.setItem('user_timezone_preference', zone)
  }, timezone)
  const month = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone }).format(new Date()).slice(0, 7)
  const [year, number] = month.split('-').map(Number)
  // UTC 下月 1 日清晨在洛杉矶仍是本月最后一天。
  const last = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10)
  await prisma.diary.createMany({ data: [4, 5].map(hour => ({
    userId, title: 'Boundary-' + hour, content: 'time zone check', tags: '[]',
    createdAt: new Date(Date.UTC(year, number, 1, hour)),
  })) })
  const calendar = async key => {
    const result = await page.request.get('/api/diaries/calendar?month=' + key + '&timezone=' + timezone)
    assert.equal(result.status(), 200)
    return result.json()
  }
  const historic = await calendar('2023-12')
  assert.ok(Object.values(historic).flat().some(row => row.title === 'Demo-64'))
  const rows = (await calendar(month))[last]
  assert.ok(rows.length >= 2)
  assert.deepEqual(Object.keys(rows[0]).sort(), ['id', 'title'])
  const nextMonth = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7)
  const nextRows = Object.values(await calendar(nextMonth)).flat()
  assert.ok(!nextRows.some(row => row.title.startsWith('Boundary-')))
  const stats = await (await page.request.get('/api/diaries/stats?timezone=' + timezone)).json()
  assert.equal(stats.currentMonthCount, Object.values(await calendar(month)).flat().length)
  await page.goto('/dashboard')
  await page.locator('article').filter({ hasText: 'Boundary-5' }).getByText(last.slice(5, 7) + '月' + last.slice(8) + '日').waitFor()
  await page.locator('aside button[aria-label^="' + last + '，"]').click()
  const choices = page.getByRole('region', { name: '当天日记' })
  await choices.getByText('Boundary-5').waitFor()
  await choices.getByText('Boundary-4').click()
  await page.waitForURL('**/diary/' + rows.find(row => row.title === 'Boundary-4').id)
  await page.goto('/dashboard')
  await page.getByLabel('下一月').click()
  await page.locator('aside button[aria-label^="' + nextMonth + '-01"]').waitFor()
  await page.getByLabel('上一月').click()
  await page.locator('aside button[aria-label^="' + last + '，"]').waitFor()
  await page.evaluate(() => {
    localStorage.removeItem('timezone_auto_detect')
    localStorage.removeItem('user_timezone_preference')
  })
  console.log('PASS calendar history, monthly boundary, multi-entry selection and timezone')
}
