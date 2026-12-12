'use client'

import { useState, useEffect } from 'react'
import {
  COMMON_TIMEZONES,
  getCurrentTimezone,
  saveUserTimezone,
  getAutoDetectTimezone,
  setAutoDetectTimezone,
  getBrowserTimezone,
  getTimezoneDisplayName,
} from '@/lib/timezone-client'

export default function TimezoneSettings() {
  const [currentTimezone, setCurrentTimezone] = useState('')
  const [autoDetect, setAutoDetect] = useState(true)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const timezone = getCurrentTimezone()
    const autoDetectSetting = getAutoDetectTimezone()
    setCurrentTimezone(timezone)
    setAutoDetect(autoDetectSetting)
    setIsLoading(false)
  }, [])

  const handleTimezoneChange = (timezone: string) => {
    setCurrentTimezone(timezone)
    saveUserTimezone(timezone)

    if (autoDetect) {
      setAutoDetect(false)
      setAutoDetectTimezone(false)
    }
  }

  const handleAutoDetectChange = (enabled: boolean) => {
    setAutoDetect(enabled)
    setAutoDetectTimezone(enabled)

    if (enabled) {
      const browserTimezone = getBrowserTimezone()
      setCurrentTimezone(browserTimezone)
    }
  }

  if (isLoading) {
    return (
      <section className="paper-card p-6">
        <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)] mb-3">
          时区设置
        </h3>
        <div className="text-sm text-[var(--paper-text-muted)]">加载中...</div>
      </section>
    )
  }

  return (
    <section className="paper-card p-6 space-y-4 text-sm">
      <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)]">
        时区设置
      </h3>

      <div className="flex items-center gap-2.5">
        <input
          type="checkbox"
          id="auto-detect"
          checked={autoDetect}
          onChange={(e) => handleAutoDetectChange(e.target.checked)}
          className="h-4 w-4 rounded accent-[var(--paper-accent)] cursor-pointer"
        />
        <label htmlFor="auto-detect" className="text-[var(--paper-text-secondary)] cursor-pointer">
          自动检测时区
        </label>
      </div>

      <div className="paper-subtle p-3.5 space-y-1">
        <div className="text-xs text-[var(--paper-text-muted)]">当前时区</div>
        <div className="font-medium text-[var(--paper-text)]">
          {getTimezoneDisplayName(currentTimezone)}
        </div>
        <div className="text-xs font-mono text-[var(--paper-text-muted)]">
          当前时间：
          {new Date().toLocaleString('zh-CN', {
            timeZone: currentTimezone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </div>
      </div>

      {!autoDetect && (
        <div>
          <label
            htmlFor="timezone-select"
            className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-2"
          >
            选择时区
          </label>
          <select
            id="timezone-select"
            value={currentTimezone}
            onChange={(e) => handleTimezoneChange(e.target.value)}
            className="paper-input w-full px-3 py-2 text-sm"
          >
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>
                {tz.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <p className="text-xs text-[var(--paper-text-muted)]">
        {autoDetect
          ? '系统将自动使用您浏览器的时区设置。所有时间显示都会根据您的本地时区进行调整。'
          : '您已选择手动设置时区。所有时间显示都会根据所选时区进行调整。'}
      </p>
    </section>
  )
}
