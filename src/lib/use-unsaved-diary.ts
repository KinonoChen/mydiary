'use client'

import { useEffect, useRef } from 'react'

const leaveEvent = 'mydiary:before-leave'

export function confirmDiaryLeave() {
  return window.dispatchEvent(new Event(leaveEvent, { cancelable: true }))
}

// Only compare the form in memory. No diary data goes into storage or browser history.
export function useUnsavedDiary(fields: object, ready = true) {
  const snapshot = JSON.stringify(fields)
  const baseline = useRef<string | null>(null)
  const released = useRef(false)

  useEffect(() => {
    if (!ready) return
    if (baseline.current === null) baseline.current = snapshot
    released.current = false
    if (snapshot === baseline.current) return

    const url = location.href
    const state = history.state
    const navigation = (window as Window & { navigation?: EventTarget & { currentEntry?: { index: number } } }).navigation
    const index = navigation?.currentEntry?.index
    const allow = () => {
      if (released.current) return true
      if (!window.confirm('日记有未保存的修改，离开后会丢失。确定离开吗？')) return false
      released.current = true
      return true
    }
    const onLeave = (event: Event) => {
      if (!allow()) event.preventDefault()
    }
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !(event.target instanceof Element)) return
      const link = event.target.closest('a[href]')
      if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.hasAttribute('download') ||
        link.origin !== location.origin || link.pathname === location.pathname && link.search === location.search) return
      if (!allow()) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      if (released.current) return
      event.preventDefault()
      event.returnValue = true
    }
    // 在支持 Navigation API 的浏览器中，在历史条目切换前拦截回退。
    const onNavigate = (event: Event) => {
      const { navigationType, destination } = event as Event & {
        navigationType: string
        destination: { sameDocument: boolean; url: string }
      }
      if (event.cancelable && navigationType === 'traverse' && destination.sameDocument &&
        destination.url !== url && !allow()) event.preventDefault()
    }
    const onPop = (event: PopStateEvent) => {
      if (location.href === url || allow()) return
      // 在 Next.js 处理历史导航前恢复原条目，保留已挂载的表单。
      event.stopImmediatePropagation()
      const next = navigation?.currentEntry?.index
      if (index !== undefined && next !== undefined && index !== next) history.go(index - next)
      else history.pushState(state, '', url)
    }
    window.addEventListener(leaveEvent, onLeave)
    document.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onUnload)
    navigation?.addEventListener('navigate', onNavigate)
    window.addEventListener('popstate', onPop, true)
    return () => {
      window.removeEventListener(leaveEvent, onLeave)
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onUnload)
      navigation?.removeEventListener('navigate', onNavigate)
      window.removeEventListener('popstate', onPop, true)
    }
  }, [ready, snapshot])

  return () => { released.current = true }
}
