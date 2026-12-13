import { decryptTitle } from '@/lib/diary-crypto.mjs'
import { prisma } from '@/lib/prisma'
import { isValidTimezone } from '@/lib/timezone-server'
import { getUnlockedSession } from '@/lib/unlocked-session'

export async function GET(request: Request) {
  const session = await getUnlockedSession()
  if (!session) return new Response(null, { status: 401 })

  const params = new URL(request.url).searchParams
  const month = params.get('month') ?? ''
  const timeZone = params.get('timezone') ?? ''
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) || !timeZone || !isValidTimezone(timeZone)) {
    return new Response(null, { status: 400 })
  }

  // 月初、月末的 UTC 偏移可能不同，先各多取一天，再按日记当天的当地日期筛选。
  const [year, monthNumber] = month.split('-').map(Number)
  const userId = session.user.id
  const rows = await prisma.diary.findMany({
    where: {
      userId,
      createdAt: {
        gte: new Date(Date.UTC(year, monthNumber - 1, 0)),
        lt: new Date(Date.UTC(year, monthNumber, 2)),
      },
    },
    select: { id: true, title: true, createdAt: true },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
  })
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone })
  const days: Record<string, { id: string; title: string }[]> = {}
  for (const row of rows) {
    const key = date.format(row.createdAt)
    if (key.slice(0, 7) !== month) continue
    const entries = days[key] ??= []
    entries.push({ id: row.id, title: decryptTitle(userId, row.id, row.title) })
  }
  return Response.json(days, { headers: { 'Cache-Control': 'private, no-store' } })
}
