/** Local calendar date, e.g. 2026-12-26 */
export function localDateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function hashDate(key: string) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x7feb352d)
  h ^= h >>> 15
  h = Math.imul(h, 0x846ca68b)
  h ^= h >>> 16
  return h >>> 0
}

/**
 * About 28% of days are light drizzle.
 * The result is fixed for a local calendar date, so closing the browser
 * does not reroll today's weather.
 */
export function isDrizzleDay(date = new Date()) {
  return hashDate(localDateKey(date)) % 100 < 28
}
