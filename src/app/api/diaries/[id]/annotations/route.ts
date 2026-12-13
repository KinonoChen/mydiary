import { randomUUID } from 'node:crypto'
import { annotationsAvailable, readAnnotations } from '@/lib/diary-annotations'
import { decryptAnnotation, encryptAnnotation } from '@/lib/diary-crypto.mjs'
import { prisma } from '@/lib/prisma'
import { getUnlockedSession } from '@/lib/unlocked-session'

type Context = { params: Promise<{ id: string }> }

async function handle(request: Request, context: Context) {
  const session = await getUnlockedSession()
  if (!session?.user.id) return new Response(null, { status: 401 })
  const userId = session.user.id
  const { id: diaryId } = await context.params
  const diary = await prisma.diary.findFirst({ where: { id: diaryId, userId }, select: { id: true } })
  if (!diary) return new Response(null, { status: 404 })
  if (!await annotationsAvailable()) {
    return Response.json({ error: '当前日记库尚未启用批注，请先添加批注表。' }, { status: 503 })
  }

  if (request.method === 'GET') {
    const notes = await readAnnotations(userId, [diaryId])
    return Response.json(notes.get(diaryId) ?? [], { headers: { 'Cache-Control': 'private, no-store' } })
  }

  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return new Response(null, { status: 415 })
  }
  const body = await request.json().catch(() => null)
  const content = typeof body?.content === 'string' ? body.content.trimEnd() : ''
  if (request.method !== 'DELETE' && !content) {
    return Response.json({ error: '批注不能为空。' }, { status: 400 })
  }

  if (request.method === 'POST') {
    const id = randomUUID()
    const now = new Date()
    await prisma.diaryAnnotation.create({
      data: { id, diaryId, content: encryptAnnotation(userId, diaryId, id, content), createdAt: now, updatedAt: now },
    })
    return Response.json({ id, content, createdAt: now, updatedAt: now }, { status: 201 })
  }

  if (typeof body?.id !== 'string' || typeof body.updatedAt !== 'string') {
    return new Response(null, { status: 400 })
  }
  const note = await prisma.diaryAnnotation.findFirst({ where: { id: body.id, diaryId } })
  if (!note) return new Response(null, { status: 404 })
  const conflict = () => Response.json({ error: '这条批注已在别处修改，请保留你的文字并刷新页面。' }, { status: 409 })
  if (note.updatedAt.toISOString() !== body.updatedAt) return conflict()
  const where = { id: note.id, diaryId, updatedAt: note.updatedAt }
  if (request.method === 'DELETE') {
    const result = await prisma.diaryAnnotation.deleteMany({ where })
    return result.count ? new Response(null, { status: 204 }) : conflict()
  }
  // 与编辑日记相同，密钥不匹配或密文损坏时不可覆盖。
  decryptAnnotation(userId, diaryId, note.id, note.content)
  const updatedAt = new Date(Math.max(Date.now(), note.updatedAt.getTime() + 1))
  const result = await prisma.diaryAnnotation.updateMany({
    where, data: { content: encryptAnnotation(userId, diaryId, note.id, content), updatedAt },
  })
  if (!result.count) return conflict()
  return Response.json({ id: note.id, content, createdAt: note.createdAt, updatedAt })
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE }
