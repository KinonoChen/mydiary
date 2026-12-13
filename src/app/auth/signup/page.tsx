'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import ThemeToggle from '@/components/ui/ThemeToggle'
import { FeatherIcon } from '@/components/ui/Icons'

export default function SignUpPage() {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    inviteCode: '',
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    if (formData.password !== formData.confirmPassword) {
      setError('两次输入的密码不一致')
      setIsLoading(false)
      return
    }

    if (formData.password.length < 6) {
      setError('密码长度至少为 6 位')
      setIsLoading(false)
      return
    }

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          inviteCode: formData.inviteCode,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || '注册失败')
      }

      router.push('/auth/signin?message=注册成功，请登录')
    } catch (err) {
      setError(err instanceof Error ? err.message : '注册失败，请重试')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--paper-bg)] py-10 px-4 sm:px-6 relative">
      <div className="fixed top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="paper-popover max-w-md w-full p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center gap-2 text-[var(--paper-text)]">
            <FeatherIcon className="w-5 h-5 text-[var(--paper-pine)]" />
            <span className="text-base font-bold paper-heading tracking-tight">MyDiary</span>
          </div>
          <h2 className="text-2xl font-bold paper-heading text-[var(--paper-text)]">
            创建 MyDiary 账号
          </h2>
          <p className="text-sm text-[var(--paper-text-secondary)]">
            开始记录你的美好时光
          </p>
          <p className="text-xs text-[var(--paper-text-muted)] pt-0.5">
            灰度测试期间，需要邀请码才能注册
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="inviteCode" className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-1.5">
              邀请码 <span className="text-[var(--paper-danger)]">*</span>
            </label>
            <input
              id="inviteCode"
              name="inviteCode"
              type="text"
              required
              value={formData.inviteCode}
              onChange={handleChange}
              className="paper-input w-full px-3.5 py-2.5 text-sm"
              placeholder="输入邀请码"
            />
          </div>

          <div>
            <label htmlFor="username" className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-1.5">
              用户名
            </label>
            <input
              id="username"
              name="username"
              type="text"
              required
              value={formData.username}
              onChange={handleChange}
              className="paper-input w-full px-3.5 py-2.5 text-sm"
              placeholder="输入用户名"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-1.5">
              邮箱地址
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={handleChange}
              className="paper-input w-full px-3.5 py-2.5 text-sm"
              placeholder="输入邮箱地址"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-1.5">
              密码
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              value={formData.password}
              onChange={handleChange}
              className="paper-input w-full px-3.5 py-2.5 text-sm"
              placeholder="输入密码（至少6位）"
            />
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-1.5">
              确认密码
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={formData.confirmPassword}
              onChange={handleChange}
              className="paper-input w-full px-3.5 py-2.5 text-sm"
              placeholder="再次输入密码"
            />
          </div>

          {error && (
            <div role="alert" className="paper-alert-error px-3.5 py-2.5 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="paper-btn-primary w-full py-2.5 px-4 text-sm cursor-pointer"
          >
            {isLoading ? '注册中...' : '注册'}
          </button>

          <div className="text-center pt-2 border-t border-[var(--paper-border)]">
            <span className="text-xs text-[var(--paper-text-secondary)]">
              已有账号？{' '}
              <Link href="/auth/signin" className="font-medium text-[var(--paper-accent)] hover:underline">
                立即登录
              </Link>
            </span>
          </div>
        </form>
      </div>
    </div>
  )
}
