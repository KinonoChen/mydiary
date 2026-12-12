// 设备信息用于限制常规手机浏览器的导出操作，无法证明设备身份。
export function isMobileExport(userAgent: string, mobileHint: boolean) {
  return mobileHint || /Mobile|iPhone|iPod|Windows Phone|Opera Mini|HarmonyOS|Android/i.test(userAgent)
}
