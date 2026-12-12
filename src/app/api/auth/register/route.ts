import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { createDefaultTagsForUser } from '@/lib/user-tags'
import { attemptLimit } from '@/lib/auth-limit'

const registrations = attemptLimit(15, 60_000)

export async function POST(request: NextRequest) {
  try {
    if (!registrations.take('register')) {
      return NextResponse.json({ message: '请求过于频繁，请稍后重试' }, { status: 429 })
    }
    const expected = process.env.REGISTRATION_INVITE_CODE
    if (!expected?.trim()) {
      return NextResponse.json({ message: '尚未配置注册邀请码' }, { status: 503 })
    }
    const { username, email, password, inviteCode } = await request.json()
    if (inviteCode !== expected) {
      return NextResponse.json({ message: '邀请码无效' }, { status: 403 })
    }

    // 验证输入
    if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string'
      || !username.trim() || !email.trim() || email.length > 320 || !password) {
      return NextResponse.json(
        { message: '用户名、邮箱和密码不能为空' },
        { status: 400 }
      )
    }

    if (password.length < 6 || bcrypt.truncates(password)) {
      return NextResponse.json(
        { message: '密码至少为 6 位且不能超过 72 字节' },
        { status: 400 }
      )
    }

    // 检查用户是否已存在
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username }
        ]
      }
    })

    if (existingUser) {
      if (existingUser.email === email) {
        return NextResponse.json(
          { message: '该邮箱已被注册' },
          { status: 400 }
        )
      }
      if (existingUser.username === username) {
        return NextResponse.json(
          { message: '该用户名已被使用' },
          { status: 400 }
        )
      }
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 12)

    // 创建用户
    const user = await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
      },
      select: {
        id: true,
        username: true,
        email: true,
        createdAt: true,
      }
    })
    
    // 为新用户创建默认标签
    await createDefaultTagsForUser(user.id)

    return NextResponse.json(
      { 
        message: '注册成功',
        user 
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('注册错误:', error)
    return NextResponse.json(
      { message: '服务器错误，请稍后重试' },
      { status: 500 }
    )
  }
}
