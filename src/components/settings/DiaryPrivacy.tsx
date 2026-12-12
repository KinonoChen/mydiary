'use client'

import { useEffect, useState } from 'react'

export default function DiaryPrivacy() {
  const [stats, setStats] = useState<{ encrypted: number; total: number }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    fetch('/api/security/diaries', { cache: 'no-store' }).then(async res => {
      if (!res.ok) throw new Error()
      setStats(await res.json())
    }).catch(() => setError('无法读取加密状态，请刷新后重试。'))
  }, [])

  async function download() {
    if (!window.confirm('文件将包含此账号全部日记的明文。请确认下载位置安全。')) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/diaries/batch?format=json', { cache: 'no-store' })
      if (!response.ok) throw new Error()
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = 'MyDiary-' + new Date().toISOString().slice(0, 10) + '.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    } catch {
      setError('导出失败，请检查登录状态和日记密钥。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-lg border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 p-6 shadow-sm space-y-3 text-sm">
      <div className="flex justify-between items-center">
        <h2 className="font-semibold text-lg">标题与正文加密</h2>
        {stats && <span>已加密 {stats.encrypted} / {stats.total} 篇</span>}
      </div>
      <p>新建或编辑保存时加密标题和正文。标签、心情、天气和日期仍以明文保存。</p>
      {stats && stats.encrypted < stats.total &&
        <p className="text-amber-700 dark:text-amber-300">还有 {stats.total - stats.encrypted} 篇旧日记未完全加密。阅读不会修改原文。</p>}
      <button disabled={busy} onClick={download} className="text-blue-600 dark:text-blue-400 font-medium">
        {busy ? '正在导出…' : '导出全部日记（明文 JSON）'}
      </button>
      {error && <p role="alert" className="text-red-600">{error}</p>}
    </section>
  )
}
