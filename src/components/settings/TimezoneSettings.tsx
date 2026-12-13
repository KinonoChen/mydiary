'use client'

import { useState, useEffect } from 'react'
import { ChevronDownIcon } from '@/components/ui/Icons'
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
      <section className="py-7">
        <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)] mb-3">
          时区设置
        </h3>
        <div className="text-sm text-[var(--paper-text-muted)]">加载中...</div>
      </section>
    )
  }

  return (
    <section className="py-7 space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)]">
          时区设置
        </h3>

        <label htmlFor="auto-detect" className="inline-flex items-center gap-2 text-xs text-[var(--paper-text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            id="auto-detect"
            checked={autoDetect}
            onChange={(e) => handleAutoDetectChange(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--paper-pine)] cursor-pointer"
          />
          <span>自动检测时区</span>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="text-xs text-[var(--paper-text-muted)]">当前时区</div>
          <div className="mt-1 font-medium text-[var(--paper-text)]">
            {getTimezoneDisplayName(currentTimezone)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--paper-text-muted)]">当前时间</div>
          <div className="mt-1 paper-num text-[var(--paper-text-secondary)]">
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
      </div>

      {!autoDetect && (
        <div className="max-w-sm">
          <label
            htmlFor="timezone-select"
            className="block text-xs text-[var(--paper-text-muted)] mb-1.5"
          >
            选择时区
          </label>
          <div className="relative">
            <select
              id="timezone-select"
              value={currentTimezone}
              onChange={(e) => handleTimezoneChange(e.target.value)}
              className="paper-underline-input appearance-none w-full pr-6 py-1.5 text-sm cursor-pointer bg-[var(--paper-bg)]"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 text-[var(--paper-text-muted)] pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2" />
          </div>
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
