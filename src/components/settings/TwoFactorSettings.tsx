'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'

const endpoint = '/api/security/two-factor'
const actions = {
  lock: '开启标签页锁',
  unlock: '关闭标签页锁',
  start: '绑定 Google Authenticator',
  enable: '确认开启',
  renew: '重新生成恢复码',
  revoke: '退出其他设备',
  disable: '关闭双重验证'
}
type Action = keyof typeof actions
type Setup = { qr: string; ticket: string; seed: string }
type Status = { enabled: boolean; browserLock: boolean; remaining: number; lastCodeLogin: boolean }

async function request(payload?: object) {
  const response = await fetch(endpoint, payload ? {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-MyDiary': 'settings' },
    body: JSON.stringify(payload)
  } : { cache: 'no-store' })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || '操作失败，请刷新重试')
  return data
}

export default function TwoFactorSettings() {
  const [status, setStatus] = useState<Status>()
  const [action, setAction] = useState<Action>()
  const [setup, setSetup] = useState<Setup>()
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    request().then(setStatus).catch(e => setError(e.message))
  }, [])

  function reset(next?: Action) {
    setAction(next)
    setSetup(undefined)
    setPassword('')
    setCode('')
    setNotice('')
    setError('')
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!action || busy) return
    setBusy(true)
    setError('')
    try {
      const data = await request({ action, password, code, ticket: setup?.ticket })
      if (action === 'start') {
        setSetup(data)
        setAction('enable')
      } else {
        reset()
        setCodes(data.codes)
        setNotice(action === 'lock' ? '已开启标签页锁。' : action === 'unlock' ? '已关闭标签页锁。'
          : action === 'disable' ? '已关闭双重验证，其他设备已退出。' : '操作成功，其他设备已退出。')
        setStatus(await request())
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  const input = 'block w-full mt-2 rounded-md border border-gray-300 dark:border-gray-600 p-2'
  const primary = 'rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50'
  return (
    <section className="rounded-lg p-6 shadow-sm border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 text-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">双重验证</h2>
        {status && <span className={status.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500'}>
          {status.enabled ? '已开启' : '未开启'}
        </span>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {codes.length > 0 ? (
        <div className="space-y-4">
          <p className="font-medium">请离线保存这 10 个一次性恢复码，仅显示一次。</p>
          <p>丢失手机时可配合密码登录。请保留至少一个恢复码用于关闭旧验证器，之后再绑定新手机。</p>
          <div className="grid gap-2 sm:grid-cols-2 font-mono select-all rounded-lg p-3 bg-gray-100 dark:bg-gray-900">
            {codes.map(value => <div key={value}>{value}</div>)}
          </div>
          <div className="flex gap-5 items-center">
            <a download="MyDiary-recovery.txt" className="text-blue-600 dark:text-blue-400"
              href={'data:text/plain;charset=utf-8,' + encodeURIComponent(codes.join('\n'))}>下载恢复码</a>
            <button className={primary} onClick={() => setCodes([])}>我已保存</button>
          </div>
        </div>
      ) : action ? (
        <form className="space-y-4" onSubmit={submit}>
          {setup ? <>
            <p>在 Google Authenticator 中点「+」扫码。二维码 10 分钟内有效，请勿分享。</p>
            <Image unoptimized src={setup.qr} alt="验证器绑定二维码" width={240} height={240} />
            <details><summary className="cursor-pointer">无法扫码？手动输入密钥</summary>
              <code className="block break-all mt-2 select-all">{setup.seed}</code>
            </details>
          </> : <>
            <p>{action === 'start' ? '验证密码后显示二维码，完成绑定会退出其他设备。'
              : action === 'lock' ? '开启后，所有设备新打开的日记标签页都要验证动态码。当前标签页保持解锁。'
              : action === 'unlock' ? '关闭后，已登录设备打开日记时将直接进入。'
              : action === 'renew' ? '原恢复码将全部失效，其他设备会退出。'
              : action === 'disable' ? '关闭后仅需密码即可登录，原恢复码失效，其他设备会退出。'
              : '仅保留当前设备的登录状态。'}</p>
            <label className="block">当前密码
              <input type="password" autoComplete="current-password" className={input} required
                value={password} onChange={e => setPassword(e.target.value)} />
            </label>
          </>}
          {action !== 'start' && !(action === 'renew' && status?.lastCodeLogin) && <label className="block">
            {setup ? '6 位动态码' : '新的动态码或未使用的恢复码'}
            <input required autoComplete="one-time-code" inputMode={setup ? 'numeric' : 'text'}
              pattern={setup ? '[0-9]{6}' : undefined} maxLength={setup ? 6 : 30}
              className={input} value={code} onChange={e => setCode(e.target.value)} />
          </label>}
          <div className="flex items-center gap-5">
            <button disabled={busy} className={primary}>{busy ? '验证中…' : actions[action]}</button>
            <button disabled={busy} type="button" onClick={() => reset()}>取消</button>
          </div>
        </form>
      ) : status && (status.enabled ? <>
        <p>重新登录时需输入动态码。剩余恢复码 {status.remaining} 个。</p>
        <div className="flex items-start gap-5 border-y border-gray-200 dark:border-gray-700 py-4">
          <div className="flex-1">
            <h3 id="browser-lock" className="font-medium">新开标签页时验证动态码</h3>
            <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
              保持登录，每次新开或关闭后再打开日记都要输入动态码。同一标签页内刷新或切换页面无需重复验证。
            </p>
          </div>
          <button type="button" role="switch" aria-labelledby="browser-lock" aria-checked={status.browserLock}
            onClick={() => reset(status.browserLock ? 'unlock' : 'lock')}
            className={'rounded-full w-11 h-6 p-1 ' + (status.browserLock ? 'bg-blue-600' : 'bg-gray-400')}>
            <span className={'block w-4 h-4 bg-white rounded-full transition-transform ' + (status.browserLock ? 'translate-x-5' : '')} />
          </button>
        </div>
        {status.lastCodeLogin && <p role="alert" className="font-medium text-amber-700 dark:text-amber-300">
          你刚用完最后一个恢复码。请在登录后 5 分钟内用当前密码重新生成恢复码。
        </p>}
        <div className="flex flex-wrap gap-5 text-blue-600 dark:text-blue-400">
          <button onClick={() => reset('renew')}>{actions.renew}</button>
          <button onClick={() => reset('revoke')}>{actions.revoke}</button>
          <button className="text-red-600 dark:text-red-400" onClick={() => reset('disable')}>{actions.disable}</button>
        </div>
      </> : <>
        <p>开启后，每次重新登录都要在密码之外提供 6 位动态码。</p>
        <button className={primary} onClick={() => reset('start')}>{actions.start}</button>
      </>)}
    </section>
  )
}
