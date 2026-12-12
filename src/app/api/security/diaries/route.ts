import { getUnlockedSession } from '@/lib/unlocked-session'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getUnlockedSession()
  if (!session) return new Response(null, { status: 401 })
  const userId = session.user.id
  const [encrypted, total] = await prisma.$transaction([
    prisma.diary.count({ where: { userId, title: { startsWith: 'mydiary:enc:title:v1:' }, content: { startsWith: 'mydiary:enc:v1:' } } }),
    prisma.diary.count({ where: { userId } })
  ])
  return Response.json({ encrypted, total }, { headers: { 'Cache-Control': 'private, no-store' } })
}
