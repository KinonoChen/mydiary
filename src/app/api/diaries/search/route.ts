import { diaryPage } from '@/lib/diary-query'
import type { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { getUnlockedSession } from '@/lib/unlocked-session'
import { prisma } from '@/lib/prisma'

// POST /api/diaries/search - 高级搜索日记
export async function POST(request: NextRequest) {
  try {
    const session = await getUnlockedSession()
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const {
      query = '',
      tags = [],
      mood,
      weather,
      dateFrom,
      dateTo,
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = body

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // 构建查询条件
    const where: Prisma.DiaryWhereInput = {
      userId: user.id
    }

    if (tags.length > 0) {
      where.OR = tags.map((tag: string) => ({ tags: { contains: tag } }))
    }

    // 心情过滤
    if (mood) {
      where.mood = mood
    }

    // 天气过滤
    if (weather) {
      where.weather = weather
    }

    // 日期范围过滤
    if (dateFrom || dateTo) {
      where.createdAt = {}
      
      if (dateFrom) {
        where.createdAt.gte = new Date(dateFrom)
      }
      
      if (dateTo) {
        const endDate = new Date(dateTo)
        endDate.setHours(23, 59, 59, 999) // 包含整天
        where.createdAt.lte = endDate
      }
    }

    // 排序选项验证
    const validSortFields = ['createdAt', 'updatedAt', 'title']
    const validSortOrders = ['asc', 'desc']
    
    const finalSortBy = validSortFields.includes(sortBy) ? sortBy : 'createdAt'
    const finalSortOrder = validSortOrders.includes(sortOrder) ? sortOrder : 'desc'

    const { total, diaries } = await diaryPage(user.id, where, { [finalSortBy]: finalSortOrder }, query, page, limit)

    // 处理tags字段
    const processedDiaries = diaries.map(diary => ({
      ...diary,
      tags: diary.tags ? JSON.parse(diary.tags) : [],
    }))

    return NextResponse.json({
      data: processedDiaries,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      searchInfo: {
        query: query.trim(),
        tags,
        mood,
        weather,
        dateFrom,
        dateTo,
        sortBy: finalSortBy,
        sortOrder: finalSortOrder
      }
    })

  } catch (error) {
    console.error('Error searching diaries:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// GET /api/diaries/search - 快速搜索（查询参数方式）
export async function GET(request: NextRequest) {
  try {
    const session = await getUnlockedSession()
    
    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const query = searchParams.get('q') || ''
    const limit = parseInt(searchParams.get('limit') || '5')

    if (!query.trim()) {
      return NextResponse.json({ data: [] })
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const { diaries } = await diaryPage(user.id, {}, { createdAt: 'desc' }, query, 1, limit)

    // 处理搜索结果，添加预览
    const processedDiaries = diaries.map(diary => ({
      id: diary.id,
      title: diary.title,
      preview: diary.content.slice(0, 100) + (diary.content.length > 100 ? '...' : ''),
      createdAt: diary.createdAt
    }))

    return NextResponse.json({ data: processedDiaries })

  } catch (error) {
    console.error('Error in quick search:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
