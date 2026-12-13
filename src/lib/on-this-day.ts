export interface MemoryEntry {
  id: string
  date: string
  anniversaryYear: number
  title: string
  preview: string
}

// 先按用户时区转换成日历日期，再用 UTC 做日期加减，避免夏令时影响天数。
export function findAnniversaries(rows: { id: string; createdAt: Date }[], timeZone: string, now: Date) {
  const format = new Intl.DateTimeFormat('sv-SE', { timeZone })
  const [year, month, day] = format.format(now).split('-').map(Number)
  // 按回忆对应的年份分组。例如 1 月 1 日的回忆可能落在上一年 12 月 31 日。
  let oldestYear = year
  const byDate = new Map<string, string[]>()
  for (const { id, createdAt } of rows) {
    const date = format.format(createdAt)
    const entryYear = Number(date.slice(0, 4))
    if (entryYear >= year) continue
    oldestYear = Math.min(oldestYear, entryYear)
    const ids = byDate.get(date) ?? []
    ids.push(id)
    byDate.set(date, ids)
  }
  const matches: { id: string; date: string; anniversaryYear: number }[] = []
  for (let y = year - 1; y >= oldestYear - 1; y--) {
    // 闰日遇到平年时，2 月 28 日和 3 月 1 日都算相邻一天。
    const missingLeapDay = month === 2 && day === 29 && new Date(Date.UTC(y, 1, 29)).getUTCMonth() !== 1
    // 每年独立匹配，同日优先，找不到时保留距离相同的两侧记录。
    const before = matches.length
    for (let distance = missingLeapDay ? 1 : 0; distance <= 3; distance++) {
      for (const offset of distance === 0 ? [0] : [-distance, distance]) {
        const shift = missingLeapDay && offset > 0 ? offset - 1 : offset
        const date = new Date(Date.UTC(y, month - 1, day + shift)).toISOString().slice(0, 10)
        for (const id of byDate.get(date) ?? []) matches.push({ id, date, anniversaryYear: y })
      }
      if (matches.length > before) break
    }
  }
  return matches
}
