'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'

const leaveEvent = 'mydiary:before-leave'
type Leave = () => void

// 部分移动浏览器按注册顺序派发 window 上的 popstate。
// 在根布局挂载时就注册，避免路由先卸载表单，再由编辑页接管回退。
let handleHistory: ((event: PopStateEvent) => void) | undefined
export function useDiaryHistoryGuard() {
  useLayoutEffect(() => {
    const capture = (event: PopStateEvent) => handleHistory?.(event)
    window.addEventListener('popstate', capture, true)
    return () => window.removeEventListener('popstate', capture, true)
  }, [])
}

export function confirmDiaryLeave(leave: Leave) {
  const event = new CustomEvent(leaveEvent, { cancelable: true, detail: leave })
  if (window.dispatchEvent(event)) leave()
}

// Only compare the form in memory. No diary data goes into storage or browser history.
export function useUnsavedDiary(fields: object, ready = true) {
  const snapshot = JSON.stringify(fields)
  const baseline = useRef<string | null>(null)
  const released = useRef(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<Leave | null>(null)

  function markSaved() {
    released.current = true
    pending.current = null
    dialog.current?.close()
  }

  function decide(discard: boolean) {
    const leave = pending.current
    pending.current = null
    dialog.current?.close()
    if (discard && leave) {
      released.current = true
      leave()
    }
  }

  useEffect(() => {
    if (!ready) return
    if (baseline.current === null) baseline.current = snapshot
    released.current = false
    if (snapshot === baseline.current) return

    const url = location.href
    const state = history.state
    const navigation = (window as Window & { navigation?: EventTarget & { currentEntry?: { index: number } } }).navigation
    const index = navigation?.currentEntry?.index
    // 移动浏览器在返回手势中可能静默拒绝 window.confirm。
    // 先取消站内跳转，用户在页面内明确放弃后才重放原操作。
    const ask = (leave: Leave) => {
      const modal = dialog.current
      if (!modal || modal.open) return
      pending.current = leave
      modal.showModal()
    }
    const onLeave = (event: Event) => {
      if (released.current) return
      event.preventDefault()
      ask((event as CustomEvent<Leave>).detail)
    }
    const onClick = (event: MouseEvent) => {
      if (released.current || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !(event.target instanceof Element)) return
      const link = event.target.closest('a[href]')
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.hasAttribute('download') ||
        link.origin !== location.origin || link.pathname === location.pathname && link.search === location.search) return
      event.preventDefault()
      event.stopImmediatePropagation()
      ask(() => link.click())
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      if (released.current) return
      event.preventDefault()
      event.returnValue = true
    }
    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as Event & {
        navigationType: string
        destination: { sameDocument: boolean; url: string; index: number }
      }
      if (released.current || !event.cancelable || navigationType !== 'traverse' ||
        !destination.sameDocument || destination.url === url || index === undefined) return
      event.preventDefault()
      ask(() => history.go(destination.index - index))
    }
    const onPop = (event: PopStateEvent) => {
      if (released.current || location.href === url) return
      // 不能预先取消历史导航时，先恢复当前条目，避免 Next.js 卸载编辑器。
      event.stopImmediatePropagation()
      const next = navigation?.currentEntry?.index
      if (index !== undefined && next !== undefined && index !== next) {
        history.go(index - next)
        ask(() => history.go(next - index))
      } else {
        history.pushState(state, '', url)
        ask(() => history.back())
      }
    }
    window.addEventListener(leaveEvent, onLeave)
    document.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onUnload)
    navigation?.addEventListener('navigate', onNavigate)
    handleHistory = onPop
    return () => {
      window.removeEventListener(leaveEvent, onLeave)
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onUnload)
      navigation?.removeEventListener('navigate', onNavigate)
      if (handleHistory === onPop) handleHistory = undefined
    }
  }, [ready, snapshot])

  return { markSaved, dialogProps: { dialog, decide } }
}
