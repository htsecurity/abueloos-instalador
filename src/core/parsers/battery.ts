const LEVEL = /^\s*level:\s*(\d+)\s*$/m
const SCALE = /^\s*scale:\s*(\d+)\s*$/m
const DEFAULT_SCALE = 100

/** Battery charge (0-100) from a `dumpsys battery` dump, or null when the phone does not report it. */
export function parseBatteryPercent(dump: string): number | null {
  const level = LEVEL.exec(dump)
  if (!level) return null
  const scaleMatch = SCALE.exec(dump)
  const scale = scaleMatch ? Number(scaleMatch[1]) : DEFAULT_SCALE
  if (scale <= 0) return null
  const percent = Math.round((Number(level[1]) * 100) / scale)
  return Math.min(100, Math.max(0, percent))
}
