/**
 * VAKİT ÇIKIŞ UYARISI — saf mantık (K-43)
 *
 * Bir farz vaktin bitmesine EXIT_WARN_MIN dakika kala uyarır.
 *   Sabah  → güneş doğuşunda biter
 *   Öğle   → ikindi girince, İkindi → akşam girince, Akşam → yatsı girince
 *   Yatsı  → ertesi günün imsakında biter
 * Çıkış saatleri calculatePrayerTimes().exits'ten gelir (AŞAĞI yuvarlanmış).
 */

export const EXIT_WARN_MIN = 10
export const EXIT_CRITICAL_MIN = 3

const MIN = 60 * 1000
const valid = (d) => d instanceof Date && !Number.isNaN(d.getTime())

const NAMES = { sabah: 'Sabah', ogle: 'Öğle', ikindi: 'İkindi', aksam: 'Akşam', yatsi: 'Yatsı' }
const NEXT = { ogle: 'ikindi', ikindi: 'aksam', aksam: 'yatsi', yatsi: 'sabah' }

/**
 * Günlerin vakit verisinden farz vakit pencereleri: { id, name, start, end, next }
 * @param {Array<object|null>} days - ardışık günler (calculatePrayerTimes çıktıları)
 */
export function vakitWindows(days) {
  const out = []
  ;(days || []).forEach((day, i) => {
    if (!day?.rows || !day.exits) return
    const row = (id) => day.rows.find((r) => r.id === id)?.time
    const nextDay = days[i + 1]
    for (const id of Object.keys(NAMES)) {
      const start = row(id)
      let end = id === 'yatsi' ? nextDay?.exits?.imsak : day.exits[id]
      if (!valid(start) || !valid(end) || end <= start) continue
      const nextId = NEXT[id]
      const nextStart =
        id === 'yatsi'
          ? nextDay?.rows?.find((r) => r.id === 'sabah')?.time
          : nextId && row(nextId)
      out.push({
        id,
        name: NAMES[id],
        start,
        end,
        next: nextId && valid(nextStart) ? { id: nextId, name: NAMES[nextId], start: nextStart } : null
      })
    }
  })
  return out.sort((a, b) => a.start - b.start)
}

/**
 * Şu anki durum:
 *  - { phase: 'son', id, name, end, minutesLeft, critical } → çıkmasına ≤ 10 dk
 *  - { phase: 'gecis', id, name, end, next }                → çıktı, sonraki henüz girmedi
 *  - null                                                    → uyarı yok
 */
export function exitWarning(days, now = new Date(), warnMin = EXIT_WARN_MIN) {
  const t = now.getTime()
  for (const w of vakitWindows(days)) {
    const end = w.end.getTime()
    if (t >= w.start.getTime() && t < end && end - t <= warnMin * MIN) {
      const minutesLeft = Math.max(1, Math.ceil((end - t) / MIN))
      return { phase: 'son', id: w.id, name: w.name, end: w.end, minutesLeft, critical: minutesLeft <= EXIT_CRITICAL_MIN }
    }
    if (w.next && t >= end && t < w.next.start.getTime()) {
      return { phase: 'gecis', id: w.id, name: w.name, end: w.end, next: w.next }
    }
  }
  return null
}
