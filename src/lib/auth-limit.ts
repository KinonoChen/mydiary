// 单进程部署。仅保留窗口内的请求，先占位再执行异步密码校验。
export function attemptLimit(max: number, windowMs: number) {
  const attempts = new Map<string, number[]>()
  return {
    take(key: string, now = Date.now()) {
      const recent = (attempts.get(key) ?? []).filter(t => t > now - windowMs)
      if (recent.length >= max) return false
      if (attempts.size >= 4096 && !attempts.has(key)) {
        for (const [name, times] of attempts) {
          if (times[times.length - 1] <= now - windowMs) attempts.delete(name)
        }
        if (attempts.size >= 4096) return false
      }
      attempts.set(key, [...recent, now])
      return true
    },
    clear(key: string) {
      attempts.delete(key)
    }
  }
}
