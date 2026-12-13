import { decryptAnnotation } from './diary-crypto.mjs'
import { prisma } from './prisma'

export interface Annotation {
  id: string
  content: string
  createdAt: string
  updatedAt: string
}

// 历史库需由所有者单独升级。没有批注表时仍可阅读和导出原日记。
export async function annotationsAvailable() {
  const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table' AND name='diary_annotations'`
  return Array.isArray(tables) && tables.length === 1
}

export async function readAnnotations(userId: string, diaryIds?: string[]) {
  const rows = await prisma.diaryAnnotation.findMany({
    where: { diary: { userId }, ...(diaryIds && { diaryId: { in: diaryIds } }) },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })
  const grouped = new Map<string, Annotation[]>()
  for (const row of rows) {
    const notes = grouped.get(row.diaryId) ?? []
    notes.push({
      id: row.id,
      content: decryptAnnotation(userId, row.diaryId, row.id, row.content),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })
    grouped.set(row.diaryId, notes)
  }
  return grouped
}
