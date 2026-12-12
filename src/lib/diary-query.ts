import type { Prisma } from '@prisma/client'
import { prisma } from './prisma'
import { decryptContent, decryptTitle } from './diary-crypto.mjs'

// 普通列表仅解密当前页。全文搜索先由 SQLite 筛选所属用户和元数据，
// 再逐批解密、匹配、分页，不在数据库中建立明文索引。
export async function diaryPage(userId: string, filters: Prisma.DiaryWhereInput,
  orderBy: Prisma.DiaryOrderByWithRelationInput, query: string, page: number, limit: number) {
  const where = { ...filters, userId }
  const select = { id: true, title: true, content: true, tags: true, mood: true,
    weather: true, createdAt: true, updatedAt: true } as const
  const byTitle = orderBy.title === 'asc' || orderBy.title === 'desc'
  const fetchRows = (skip: number, take: number) => prisma.diary.findMany({
    where, orderBy: byTitle ? { id: 'asc' } : [orderBy, { id: 'asc' }], select, skip, take
  })
  const offset = (page - 1) * limit
  const term = query.trim().toLowerCase()
  type Row = Awaited<ReturnType<typeof fetchRows>>[number]
  const decrypt = (row: Row) => ({ ...row, title: decryptTitle(userId, row.id, row.title), content: decryptContent(userId, row.id, row.content) })
  if (!term && !byTitle) {
    const total = await prisma.diary.count({ where })
    return { total, diaries: (await fetchRows(offset, limit)).map(decrypt) }
  }
  let total = 0
  const diaries: Row[] = []
  for (let skip = 0; ; skip += 100) {
    const rows = await fetchRows(skip, 100)
    for (const row of rows) {
      const diary = decrypt(row)
      if (!diary.title.toLowerCase().includes(term) && !diary.content.toLowerCase().includes(term)) continue
      if (byTitle || (total >= offset && diaries.length < limit)) diaries.push(diary)
      total++
    }
    if (rows.length < 100) break
  }
  if (byTitle) {
    // 先按解密后的标题排序，再分页。字节比较与 SQLite 默认 BINARY 排序一致。
    const direction = orderBy.title === 'asc' ? 1 : -1
    diaries.sort((a, b) => direction * Buffer.compare(Buffer.from(a.title), Buffer.from(b.title)))
    return { total, diaries: diaries.slice(offset, offset + limit) }
  }
  return { total, diaries }
}
