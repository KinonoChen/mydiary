// node --import tsx --test tests/on-this-day.test.cjs
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { findAnniversaries } = require('../src/lib/on-this-day.ts')

function matches(now, timestamps, timezone = 'UTC') {
  const rows = timestamps.map((timestamp, i) => ({ id: String(i), createdAt: new Date(timestamp) }))
  return findAnniversaries(rows, timezone, new Date(now)).map(row => row.date)
}

test('同日优先，保留历年同一天的多篇记录，排除今年和未来', () => {
  assert.deepEqual(matches('2026-12-13', [
    '2026-12-13', '2025-12-13', '2025-12-13T23:59Z', '2024-12-13', '2023-12-14', '2027-12-13',
  ]), ['2025-12-13', '2025-12-13', '2024-12-13', '2023-12-14'])
})

test('按所选时区计算今天和日记日期，夏令时切换不漂移', () => {
  assert.deepEqual(matches('2026-03-09T06:30Z', ['2025-03-08T07:30Z', '2025-03-09T07:30Z'],
    'America/Los_Angeles'), ['2025-03-08'])
  assert.deepEqual(matches('2026-12-12T16:01Z', ['2025-12-12T16:00Z'], 'Asia/Hong_Kong'), ['2025-12-13'])
})

test('只取前后三天内最近的日期，跨年时排除昨天和今年', () => {
  assert.deepEqual(matches('2026-01-01', ['2025-12-31', '2024-12-31', '2023-01-02', '2024-01-03']),
    ['2024-12-31', '2024-01-03', '2023-01-02'])
  assert.deepEqual(matches('2026-12-31', ['2026-01-01', '2025-01-03']), ['2025-01-03'])
  assert.deepEqual(matches('2026-01-01', ['2025-12-31', '2024-12-28']), [])
  assert.deepEqual(matches('2026-01-01', []), [])
})

test('闰日优先匹配闰日，平年的二月末和三月初同样近', () => {
  const adjacent = ['2023-02-28', '2023-03-01']
  assert.deepEqual(matches('2024-02-29', adjacent), adjacent)
  assert.deepEqual(matches('2024-02-29', [...adjacent, '2020-02-29']), [...adjacent, '2020-02-29'])
  assert.deepEqual(matches('2025-03-01', ['2024-02-29', '2024-02-28']), ['2024-02-29'])
})

test('逐年独立取最近日期，跨年按对应的回忆年份分组，跳过空年', () => {
  const dates = ['2025-01-01', '2024-12-31', '2024-01-03', '2021-12-29', '2020-12-28']
  const rows = dates.map(date => ({ id: date, createdAt: new Date(date) }))
  const results = findAnniversaries(rows, 'UTC', new Date('2026-01-01'))
  assert.deepEqual(results.map(row => [row.anniversaryYear, row.date]), [
    [2025, '2025-01-01'], [2024, '2024-01-03'], [2022, '2021-12-29'],
  ])
})
