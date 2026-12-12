import { NextRequest, NextResponse } from 'next/server'
import { getUnlockedSession } from '@/lib/unlocked-session'
import { prisma } from '@/lib/prisma'
import { getTimezoneTime, formatTimezoneDate } from '@/lib/timezone-server'

// 调试连续天数计算的API
export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV !== 'development') return new Response(null, { status: 404 })
  try {
    const session = await getUnlockedSession()

    if (!session?.user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 获取用户时区参数，默认使用UTC
    const { searchParams } = new URL(request.url)
    const userTimezone = searchParams.get('timezone') || 'UTC'

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email: session.user.email }
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // 获取所有日记
    const allDiaries = await prisma.diary.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        createdAt: true
      }
    })

    // 转换为用户时区的日期
    const diariesWithUserDate = allDiaries.map(diary => ({
      id: diary.id,
      createdAt: diary.createdAt,
      userDate: formatTimezoneDate(diary.createdAt, userTimezone),
      userDateTime: new Date(diary.createdAt.toLocaleString("en-US", { timeZone: userTimezone })).toLocaleString('zh-CN')
    }))

    // 按日期分组
    const dateGroups: { [key: string]: typeof diariesWithUserDate } = {}
    diariesWithUserDate.forEach(diary => {
      const date = diary.userDate
      if (!dateGroups[date]) {
        dateGroups[date] = []
      }
      dateGroups[date].push(diary)
    })

    // 获取唯一日期并排序
    const uniqueDates = [...new Set(diariesWithUserDate.map(d => d.userDate))]
      .sort((a, b) => b.localeCompare(a)) // 降序排列

    // 计算连续天数（复制原逻辑）
    let streakDays = 0
    const today = getTimezoneTime(userTimezone)
    today.setHours(0, 0, 0, 0)
    
    const todayStr = today.toISOString().split('T')[0]
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = yesterday.toISOString().split('T')[0]

    const debugInfo = {
      todayStr,
      yesterdayStr,
      latestDiaryDate: uniqueDates[0] || null,
      isLatestToday: false,
      isLatestYesterday: false,
      calculationSteps: [] as Record<string, unknown>[]
    }

    if (uniqueDates.length > 0) {
      const latestDiaryDate = uniqueDates[0]
      debugInfo.isLatestToday = latestDiaryDate === todayStr
      debugInfo.isLatestYesterday = latestDiaryDate === yesterdayStr

      // 如果最近的日记不是今天或昨天，连续天数为0
      if (latestDiaryDate !== todayStr && latestDiaryDate !== yesterdayStr) {
        streakDays = 0
        debugInfo.calculationSteps.push({
          step: 'initial_check',
          message: '最近的日记不是今天或昨天，连续天数为0',
          latestDiaryDate,
          todayStr,
          yesterdayStr
        })
      } else {
        // 从最近有日记的日期开始往前计算连续天数
        const latestDate = new Date(latestDiaryDate)
        const currentCheckDate = new Date(latestDate)

        for (const dateStr of uniqueDates) {
          const checkDateStr = currentCheckDate.toISOString().split('T')[0]
          
          debugInfo.calculationSteps.push({
            step: 'checking',
            dateStr,
            checkDateStr,
            matches: dateStr === checkDateStr,
            currentStreak: streakDays
          })

          if (dateStr === checkDateStr) {
            streakDays++
            // 往前推一天
            currentCheckDate.setDate(currentCheckDate.getDate() - 1)
          } else {
            // 如果当前检查的日期没有日记，结束连续计算
            debugInfo.calculationSteps.push({
              step: 'break',
              message: '发现不连续的日期，停止计算',
              dateStr,
              checkDateStr
            })
            break
          }
        }
      }
    }

    return NextResponse.json({
      totalDiaries: allDiaries.length,
      uniqueDatesCount: uniqueDates.length,
      streakDays,
      debugInfo,
      uniqueDates,
      dateGroups: Object.entries(dateGroups).map(([date, diaries]) => ({
        date,
        count: diaries.length,
        diaries: diaries.map(d => ({
          id: d.id,
          userDateTime: d.userDateTime
        }))
      })).sort((a, b) => b.date.localeCompare(a.date)),
      diariesWithUserDate: diariesWithUserDate.slice(0, 10) // 只返回前10条用于调试
    })

  } catch (error) {
    console.error('Error in debug streak:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
