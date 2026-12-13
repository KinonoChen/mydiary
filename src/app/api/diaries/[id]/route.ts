import { decryptTitle, encryptTitle, decryptContent, encryptContent } from '@/lib/diary-crypto.mjs'
import { NextRequest, NextResponse } from 'next/server'
import { getUnlockedSession } from '@/lib/unlocked-session'
import { prisma } from '@/lib/prisma'
import { isValidTimezone } from '@/lib/timezone-server'

async function adjacentDays(userId: string, createdAt: Date, timeZone: string) {
  const format = new Intl.DateTimeFormat('sv-SE', { timeZone })
  const currentDay = format.format(createdAt)

  // 从当前时间向两侧找，跳过同一当地日期的其他记录，无需假设每天恰好 24 小时。
  async function nearest(direction: 'asc' | 'desc') {
    let cursor = createdAt
    const take = 12
    for (;;) {
      const rows = await prisma.diary.findMany({
        where: { userId, createdAt: direction === 'asc' ? { gt: cursor } : { lt: cursor } },
        orderBy: [{ createdAt: direction }, { id: 'asc' }],
        select: { id: true, createdAt: true },
        take,
      })
      for (const row of rows) {
        const date = format.format(row.createdAt)
        if (date !== currentDay) return { id: row.id, date }
      }
      if (rows.length < take) return null
      cursor = rows[rows.length - 1].createdAt
    }
  }
  const [previous, next] = await Promise.all([nearest('desc'), nearest('asc')])
  return { previous, next }
}

// GET /api/diaries/[id] - 根据ID获取单个日记
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getUnlockedSession()
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const params = await context.params
    const diaryId = params.id
    const timeZone = request.nextUrl.searchParams.get('timezone')
    if (timeZone !== null && !isValidTimezone(timeZone)) {
      return NextResponse.json({ error: 'Invalid timezone' }, { status: 400 })
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // 查找日记并验证所有权
    const diary = await prisma.diary.findFirst({
      where: {
        id: diaryId,
        userId: user.id
      },
      select: {
        id: true,
        title: true,
        content: true,
        tags: true,
        mood: true,
        weather: true,
        createdAt: true,
        updatedAt: true
      }
    })

    if (!diary) {
      return NextResponse.json(
        { error: 'Diary not found or access denied' },
        { status: 404 }
      )
    }

    // 处理tags字段
    const processedDiary = {
      ...diary,
      adjacent: timeZone ? await adjacentDays(user.id, diary.createdAt, timeZone) : undefined,
      title: decryptTitle(user.id, diary.id, diary.title),
      content: decryptContent(user.id, diary.id, diary.content),
      tags: diary.tags ? JSON.parse(diary.tags) : [],
      mood: diary.mood ? JSON.parse(diary.mood) : [],
      weather: diary.weather ? JSON.parse(diary.weather) : []
    }

    return NextResponse.json(processedDiary)

  } catch (error) {
    console.error('Error fetching diary:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// PUT /api/diaries/[id] - 更新日记
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getUnlockedSession()
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const params = await context.params
    const diaryId = params.id
    const body = await request.json()
    const { title, content, tags = [], mood, weather, createdAt } = body

    // 验证必填字段
    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      )
    }
    
    // 验证去除末尾空白后的内容是否为空
    if (!title.trim() || !content.replace(/\s+$/, '').trim()) {
      return NextResponse.json(
        { error: 'Title and content cannot be empty' },
        { status: 400 }
      )
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // 检查日记是否存在并属于当前用户
    const existingDiary = await prisma.diary.findFirst({
      where: {
        id: diaryId,
        userId: user.id
      }
    })

    if (!existingDiary) {
      return NextResponse.json(
        { error: 'Diary not found or access denied' },
        { status: 404 }
      )
    }

    // 确保 tags 是数组并进行序列化
    const processedTags = Array.isArray(tags) ? tags : []

    // 新增：处理 mood 和 weather，确保是数组，并进行序列化
    const processedMood = Array.isArray(mood) && mood.length > 0 ? JSON.stringify(mood) : null
    const processedWeather = Array.isArray(weather) && weather.length > 0 ? JSON.stringify(weather) : null

    // 处理创建时间
    let diaryCreatedAt = existingDiary.createdAt
    if (createdAt) {
      const customDate = new Date(createdAt)
      if (!isNaN(customDate.getTime())) {
        diaryCreatedAt = customDate
      }
    }

    // 密钥错误或正文损坏时禁止覆盖原记录。
    decryptTitle(user.id, diaryId, existingDiary.title)
    decryptContent(user.id, diaryId, existingDiary.content)
    const updatedDiary = await prisma.diary.update({
      where: { id: diaryId },
      data: {
        title: encryptTitle(user.id, diaryId, title.trim()),
        content: encryptContent(user.id, diaryId, content.trimEnd()),
        tags: JSON.stringify(processedTags),
        mood: processedMood,
        weather: processedWeather,
        updatedAt: new Date(),
        createdAt: diaryCreatedAt
      },
      select: {
        id: true,
        title: true,
        content: true,
        tags: true,
        mood: true,
        weather: true,
        createdAt: true,
        updatedAt: true
      }
    })

    // 处理返回的 tags, mood, weather 字段
    const processedUpdatedDiary = {
      ...updatedDiary,
      title: decryptTitle(user.id, diaryId, updatedDiary.title),
      content: decryptContent(user.id, diaryId, updatedDiary.content),
      tags: processedTags,
      mood: updatedDiary.mood ? JSON.parse(updatedDiary.mood) : [],
      weather: updatedDiary.weather ? JSON.parse(updatedDiary.weather) : []
    }

    return NextResponse.json(processedUpdatedDiary)

  } catch (error) {
    console.error('Error updating diary:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// DELETE /api/diaries/[id] - 删除日记
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getUnlockedSession()
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const params = await context.params
    const diaryId = params.id

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // 检查日记是否存在并属于当前用户
    const existingDiary = await prisma.diary.findFirst({
      where: {
        id: diaryId,
        userId: user.id
      }
    })

    if (!existingDiary) {
      return NextResponse.json(
        { error: 'Diary not found or access denied' },
        { status: 404 }
      )
    }

    // 删除日记
    await prisma.diary.delete({
      where: { id: diaryId }
    })

    return NextResponse.json({ message: 'Diary deleted successfully' })

  } catch (error) {
    console.error('Error deleting diary:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
