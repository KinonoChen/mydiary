'use client'

import { Suspense, useState, useEffect } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'

export default function SignInPage() {
  return <Suspense fallback={null}><SignInContent /></Suspense>
}

function SignInContent() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [challenge, setChallenge] = useState(false)
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    // 检查URL参数中是否有成功消息
    const message = searchParams.get('message')
    if (message) {
      setSuccessMessage(message)
    }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setSuccessMessage('')

    try {
      const result = await signIn('credentials', {
        email,
        password,
        code: challenge ? code : '',
        redirect: false,
      })

      if (result?.error === 'MFA_REQUIRED') {
        setChallenge(true)
      } else if (challenge && (!result?.ok || result.error)) {
        setCode('')
        setError('验证码无效或已使用，请换一组再试。尝试过多时请等待 5 分钟。')
      } else if (!result?.ok || result.error) {
        setError('登录失败，请核对邮箱和密码。尝试过多时请稍后再试。')
      } else {
        // 登录成功，重定向到仪表板
        router.replace(recovery ? '/settings' : '/dashboard')
      }
    } catch (error) {
      setError('登录失败，请重试')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-warm-gray dark:bg-gray-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <div className="flex justify-center">
            <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center">
              <span className="text-2xl text-white">📔</span>
            </div>
          </div>
          <h2 className="mt-6 text-center text-3xl font-bold text-gray-900 dark:text-white">
            {challenge ? '双重验证' : '登录到 MyDiary'}
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
            {challenge ? email : '记录生活的美好时光'}
          </p>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          {challenge ? (
            <div className="space-y-4">
              <label htmlFor="code" className="block text-sm dark:text-gray-200">
                {recovery ? '输入一个未使用的恢复码' : '输入 Google Authenticator 中的 6 位动态码'}
              </label>
              <input id="code" autoFocus required autoComplete="one-time-code"
                inputMode={recovery ? 'text' : 'numeric'} maxLength={recovery ? 30 : 6}
                pattern={recovery ? undefined : '[0-9]{6}'}
                value={code} onChange={e => setCode(e.target.value)}
                className="w-full rounded-lg border p-3 text-center font-mono tracking-wider dark:text-white"
                placeholder={recovery ? 'XXXX-XXXX-XXXX-XXXX-XXXX' : '000000'} />
              <div className="flex justify-between text-sm text-blue-600 dark:text-blue-400">
                <button type="button" disabled={isLoading} onClick={() => {
                  setRecovery(!recovery); setCode(''); setError('')
                }}>{recovery ? '使用动态码' : '使用恢复码'}</button>
                <button type="button" disabled={isLoading} onClick={() => {
                  setChallenge(false); setRecovery(false); setPassword(''); setCode(''); setError('')
                }}>返回登录</button>
              </div>
            </div>
          ) : <div className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                邮箱地址
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-warm-gray dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="输入你的邮箱"
              />
            </div>
            
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                密码
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-warm-gray dark:bg-gray-700 text-gray-900 dark:text-white"
                placeholder="输入你的密码"
              />
            </div>
          </div>}

          {successMessage && (
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md p-3">
              <div className="text-sm text-green-600 dark:text-green-400">
                {successMessage}
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3">
              <div className="text-sm text-red-600 dark:text-red-400">
                {error}
              </div>
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={isLoading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? '登录中...' : challenge ? '验证并登录' : '登录'}
            </button>
          </div>

          <div className="text-center space-y-2">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              还没有账号？{' '}
              <Link href="/auth/signup" className="font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300">
                立即注册
              </Link>
            </span>
            <div className="text-xs text-gray-500 dark:text-gray-500">
              🎯 注册需要邀请码，请联系管理员获取
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
