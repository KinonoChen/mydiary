// 必须早于 NextAuth 首次获取 session。仅在真正刷新时复用随机值，
// 避免复制标签、恢复关闭的标签或 window.open 继承原标签的解锁状态。
function installTabProof() {
  const installed = Symbol.for('mydiary.tabFetch')
  if (Reflect.has(window, installed)) return
  const key = 'mydiary.tab.v2'
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  let tab = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('')
  try {
    const previous = sessionStorage.getItem(key)
    if (navigation?.type === 'reload' && previous && /^[a-f0-9]{64}$/.test(previous)) tab = previous
    sessionStorage.setItem(key, tab)
  } catch {
    // 存储受限时仅在当前文档中有效。
  }

  const original = window.fetch.bind(window)
  window.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.href)
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return original(input, init)
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    headers.set('X-MyDiary-Tab', tab)
    return original(input, { ...init, headers, redirect: 'error' })
  }
  Reflect.set(window, installed, true)
}

installTabProof()
export {}
