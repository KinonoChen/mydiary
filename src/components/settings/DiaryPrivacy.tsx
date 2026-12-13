'use client'

import { useEncryptionStatus } from '@/components/providers/EncryptionStatus'
import { isMobileExport } from '@/lib/diary-export'
import { useEffect, useState } from 'react'

export default function DiaryPrivacy() {
  const stats = useEncryptionStatus()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [canExport, setCanExport] = useState(false)

  useEffect(() => {
    const screen = window.matchMedia('(min-width: 64rem)')
    const browser = navigator as Navigator & { userAgentData?: { mobile: boolean } }
    const mobile = isMobileExport(browser.userAgent, !!browser.userAgentData?.mobile)
    const update = () => setCanExport(screen.matches && !mobile)
    update()
    screen.addEventListener('change', update)
    return () => screen.removeEventListener('change', update)
  }, [])

  async function download() {
    if (!canExport) return
    if (!window.confirm('文件将包含此账号全部日记和批注的明文。请确认下载位置安全。')) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/diaries/batch?format=json', { cache: 'no-store' })
      if (response.status === 403) {
        setError('请使用电脑端导出日记。')
        return
      }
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
    <section className="py-7 space-y-3 text-sm text-[var(--paper-text)]">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2 className="font-bold text-lg paper-heading">标题与正文加密</h2>
        {stats === null && <span role="alert">无法读取加密状态</span>}
        {stats && (
          <span className="paper-badge-ok px-2.5 py-0.5 text-xs paper-num font-medium">
            已加密 {stats.encrypted} / {stats.total} 篇
          </span>
        )}
      </div>
      <p className="text-[var(--paper-text-secondary)]">
        标题、正文和批注分别加密保存。标签、心情、天气和日期仍以明文保存。
      </p>
      {stats && stats.encrypted < stats.total && (
        <p className="text-xs text-[var(--paper-warn)]">
          还有 {stats.total - stats.encrypted} 篇旧日记未完全加密。阅读不会修改原文。
        </p>
      )}
      {canExport && (
        <div className="pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={download}
            className="paper-btn-secondary px-4 py-1.5 text-xs cursor-pointer"
          >
            {busy ? '正在导出…' : '导出全部日记（明文 JSON）'}
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-[var(--paper-danger)]">{error}</p>}
    </section>
  )
}
