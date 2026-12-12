import { getUnlockedSession } from '@/lib/unlocked-session'
import { prisma } from '@/lib/prisma'
import { decryptContent, decryptTitle } from '@/lib/diary-crypto.mjs'

// 关键词不放在 URL 中。时间线只需要摘要，完整正文仅用于服务端匹配。
export async function POST(request: Request) {
  const session = await getUnlockedSession()
  if (!session) return new Response(null, { status: 401 })
  const query = (await request.json().catch(() => null))?.query
  if (typeof query !== 'string') return new Response(null, { status: 400 })
  const term = query.trim().toLowerCase()
  const userId = session.user.id
  const data = []
  for (let skip = 0; ; skip += 100) {
    if (request.signal.aborted) return new Response(null, { status: 499 })
    const rows = await prisma.diary.findMany({
      where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip, take: 100,
    })
    for (const row of rows) {
      const title = decryptTitle(userId, row.id, row.title)
      const content = decryptContent(userId, row.id, row.content)
      if (term && !title.toLowerCase().includes(term) && !content.toLowerCase().includes(term)) continue
      data.push({
        id: row.id, title, content: content.slice(0, 101), wordCount: content.length,
        tags: JSON.parse(row.tags || '[]'), mood: JSON.parse(row.mood || '[]'),
        weather: JSON.parse(row.weather || '[]'), createdAt: row.createdAt, updatedAt: row.updatedAt,
      })
    }
    if (rows.length < 100) break
  }
  return Response.json({ data }, { headers: { 'Cache-Control': 'private, no-store' } })
}
