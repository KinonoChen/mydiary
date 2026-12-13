import { prisma } from '@/lib/prisma'
import { getUnlockedSession } from '@/lib/unlocked-session'

export async function GET(request: Request) {
  const session = await getUnlockedSession()
  if (!session?.user.id) return new Response(null, { status: 401 })

  const current = new URL(request.url).searchParams.get('exclude') ?? ''
  // 只抽取 ID，标题和正文仍由日记详情接口校验归属后解密。
  const [entry] = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM diaries
    WHERE userId = ${session.user.id} AND id <> ${current}
    ORDER BY RANDOM() LIMIT 1
  `
  return Response.json({ id: entry?.id ?? null }, { headers: { 'Cache-Control': 'private, no-store' } })
}
