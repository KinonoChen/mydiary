import { decryptContent } from '@/lib/diary-crypto.mjs'
import { NextRequest, NextResponse } from 'next/server'
import { getUnlockedSession } from '@/lib/unlocked-session'
import { prisma } from '@/lib/prisma'
import { isValidTimezone } from '@/lib/timezone-server'

// GET /api/diaries/stats - 获取用户日记统计信息
export async function GET(request: NextRequest) {
  try {
    const session = await getUnlockedSession()

    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 获取用户时区参数，默认使用浏览器时区
    const { searchParams } = new URL(request.url)
    const timezone = searchParams.get('timezone') || 'UTC'
    const date = new Intl.DateTimeFormat('sv-SE', { timeZone: isValidTimezone(timezone) ? timezone : 'UTC' })
    const today = date.format(new Date())
    const currentMonth = today.slice(0, 7)

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // 心情分布统计
    const moodStats = await prisma.diary.groupBy({
      by: ['mood'],
      where: {
        userId: user.id,
        mood: { not: null }
      },
      _count: true,
      orderBy: {
        _count: {
          mood: 'desc'
        }
      }
    })

    // 天气分布统计
    const weatherStats = await prisma.diary.groupBy({
      by: ['weather'],
      where: {
        userId: user.id,
        weather: { not: null }
      },
      _count: true,
      orderBy: {
        _count: {
          weather: 'desc'
        }
      }
    })

    // 同一次解密同时统计总字数和本月字数。按当日的时区偏移归类，兼容夏令时切换。
    const entries = await prisma.diary.findMany({
      where: { userId: user.id },
      select: { id: true, createdAt: true, content: true }
    })
    const monthlyStatsMap: Record<string, number> = {}
    const days = new Set<string>()
    let totalWords = 0
    let currentMonthWords = 0
    for (const entry of entries) {
      const day = date.format(entry.createdAt)
      const month = day.slice(0, 7)
      days.add(day)
      monthlyStatsMap[month] = (monthlyStatsMap[month] || 0) + 1
      const words = decryptContent(user.id, entry.id, entry.content).length
      totalWords += words
      if (month === currentMonth) currentMonthWords += words
    }

    // 转换为数组并排序，取最近12个月
    const processedMonthlyStats = Object.entries(monthlyStatsMap)
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => b.month.localeCompare(a.month))
      .slice(0, 12)

    // 获取所有日记的标签并统计
    const diariesWithTags = await prisma.diary.findMany({
      where: {
        userId: user.id,
        tags: { not: '' }
      },
      select: {
        tags: true
      }
    })

    // 处理标签统计
    const tagsCount: { [key: string]: number } = {}
    diariesWithTags.forEach(diary => {
      if (diary.tags) {
        try {
          const tags = JSON.parse(diary.tags) as string[]
          tags.forEach(tag => {
            tagsCount[tag] = (tagsCount[tag] || 0) + 1
          })
        } catch (error) {
          console.error('Error parsing tags:', error)
        }
      }
    })

    // 将标签转换为数组并按使用频率排序
    const tagsArray = Object.entries(tagsCount)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20) // 取前20个最常用标签

    // 以日历日期为单位回溯，不假定相邻两天刚好相差 24 小时。
    const cursor = new Date(today + 'T00:00:00Z')
    if (!days.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1)
    let streakDays = 0
    while (days.has(cursor.toISOString().slice(0, 10))) {
      streakDays++
      cursor.setUTCDate(cursor.getUTCDate() - 1)
    }

    const stats = {
      total: entries.length,
      streak: streakDays,
      totalWords,
      currentMonthWords,
      currentMonthCount: monthlyStatsMap[currentMonth] || 0,
      mood: moodStats.map(item => ({
        mood: item.mood,
        count: item._count
      })),
      weather: weatherStats.map(item => ({
        weather: item.weather,
        count: item._count
      })),
      monthly: processedMonthlyStats,
      tags: tagsArray,
      averagePerMonth: processedMonthlyStats.length > 0 
        ? Math.round(processedMonthlyStats.reduce((sum, item) => sum + item.count, 0) / processedMonthlyStats.length)
        : 0
    }

    return NextResponse.json(stats)

  } catch (error) {
    console.error('Error fetching diary stats:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
