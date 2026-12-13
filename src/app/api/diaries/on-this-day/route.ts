import { decryptContent, decryptTitle } from '@/lib/diary-crypto.mjs'
import { findAnniversaries, type MemoryEntry } from '@/lib/on-this-day'
import { prisma } from '@/lib/prisma'
import { isValidTimezone } from '@/lib/timezone-server'
import { getUnlockedSession } from '@/lib/unlocked-session'

export async function GET(request: Request) {
  const session = await getUnlockedSession()
  if (!session?.user?.id) return new Response(null, { status: 401 })

  const timeZone = new URL(request.url).searchParams.get('timezone')
  if (!timeZone || !isValidTimezone(timeZone)) return new Response(null, { status: 400 })

  const userId = session.user.id
  const dates = await prisma.diary.findMany({
    where: { userId },
    select: { id: true, createdAt: true },
  })
  const matches = findAnniversaries(dates, timeZone, new Date())
  const days = new Map(matches.map(row => [row.id, row]))
  const rows = matches.length ? await prisma.diary.findMany({
    where: { userId, id: { in: matches.map(row => row.id) } },
    select: { id: true, title: true, content: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  }) : []

  const entries: MemoryEntry[] = rows.map(({ id, title, content }) => {
    const text = decryptContent(userId, id, content).trim().replace(/\s+/g, ' ')
    const preview = Array.from(text.slice(0, 240)).slice(0, 120).join('')
    return {
      ...days.get(id)!,
      title: decryptTitle(userId, id, title),
      preview: preview.length < text.length ? preview + '…' : preview,
    }
  })
  return Response.json(entries, { headers: { 'Cache-Control': 'private, no-store' } })
}
