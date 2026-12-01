import { describe, expect, it } from 'vitest'
import { calculatePrayerTimes } from './prayerTimes'
import { exitWarning, vakitWindows } from './vakitCikis'
import { buildReminderEvents, DEFAULT_REMINDER_SETTINGS, normalizeReminderSettings, reminderText } from './reminders'
import { buildIcs } from './ics'

const ISTANBUL = { lat: 41.01, lon: 28.98 }
const gun = (d) => calculatePrayerTimes(ISTANBUL, new Date(2026, 10, d, 12), {})
const days = [gun(21), gun(22), gun(23)]
const bugun = days[1]
const vakit = (id) => bugun.rows.find((r) => r.id === id).time
const dk = (n) => n * 60 * 1000
const hm = (d) =>
  new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(d)

describe('vakit çıkışları (K-43)', () => {
  it('çıkış AŞAĞI yuvarlanır: ikindi 15:24:15 → öğle 15:24\'te çıkar, ikindi 15:25\'te girer', () => {
    // Diyanet 22.11.2026 İstanbul ikindi 15:25 (prayerTimes.test.js)
    expect(hm(bugun.exits.ogle)).toBe('15:24')
    expect(bugun.rows.find((r) => r.id === 'ikindi').text).toBe('15:25')
  })
  it('hiçbir çıkış, sonraki vaktin girişinden sonra değil', () => {
    expect(bugun.exits.ogle <= vakit('ikindi')).toBe(true)
    expect(bugun.exits.ikindi <= vakit('aksam')).toBe(true)
    expect(bugun.exits.aksam <= vakit('yatsi')).toBe(true)
  })
  it('5 farz vakit penceresi; yatsı ertesi günün imsakında biter', () => {
    const w = vakitWindows(days).filter((x) => x.start >= vakit('sabah') && x.start < days[2].rows[0].time)
    expect(w.map((x) => x.id)).toEqual(['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi'])
    const yatsi = w.find((x) => x.id === 'yatsi')
    expect(yatsi.end.getTime()).toBe(days[2].exits.imsak.getTime())
    expect(yatsi.next.id).toBe('sabah')
  })
})

describe('exitWarning', () => {
  const end = bugun.exits.ogle
  it('çıkıştan 11 dk önce uyarı yok', () => {
    expect(exitWarning(days, new Date(end.getTime() - dk(11)))).toBeNull()
  })
  it('10 dk kala "son", 10 dk', () => {
    const s = exitWarning(days, new Date(end.getTime() - dk(10)))
    expect(s).toMatchObject({ phase: 'son', id: 'ogle', minutesLeft: 10, critical: false })
  })
  it('2,5 dk kala kritik, 3 dk', () => {
    const s = exitWarning(days, new Date(end.getTime() - dk(2.5)))
    expect(s).toMatchObject({ phase: 'son', id: 'ogle', minutesLeft: 3, critical: true })
  })
  it('çıkış ile ikindi girişi arası: geçiş, ikindiyi bekle', () => {
    const s = exitWarning(days, new Date(end.getTime() + 20 * 1000))
    expect(s).toMatchObject({ phase: 'gecis', id: 'ogle', next: { id: 'ikindi' } })
  })
  it('ikindi girince öğle uyarısı biter', () => {
    expect(exitWarning(days, vakit('ikindi'))).toBeNull()
  })
  it('gece yarısından sonra: dünkü yatsı imsaka 5 dk kala uyarır', () => {
    const imsak = bugun.exits.imsak
    expect(exitWarning(days, new Date(imsak.getTime() - dk(5)))).toMatchObject({ phase: 'son', id: 'yatsi' })
  })
  it('sabah güneş doğuşunda biter', () => {
    expect(exitWarning(days, new Date(bugun.exits.sabah.getTime() - dk(4)))).toMatchObject({ phase: 'son', id: 'sabah' })
  })
  it('konum yoksa (gün verisi yok) uyarı yok', () => {
    expect(exitWarning([], new Date())).toBeNull()
  })
})

describe('çıkış bildirimi ve takvim', () => {
  const ayar = (patch = {}) => normalizeReminderSettings({ ...DEFAULT_REMINDER_SETTINGS, enabled: true, ...patch })
  it('varsayılan açık; eski kayıtta alan yoksa da açık', () => {
    expect(ayar().exitWarning).toBe(true)
    expect(normalizeReminderSettings({ enabled: true }).exitWarning).toBe(true)
    expect(ayar({ exitWarning: false }).exitWarning).toBe(false)
  })
  it('olay çıkıştan tam 10 dk önce; kapalıysa yok; seçili olmayan vakit için yok', () => {
    const ev = buildReminderEvents(days, ayar()).filter((e) => e.kind === 'cikis')
    const ogle = ev.find((e) => e.id === 'ogle' && e.prayerTime.getTime() === bugun.exits.ogle.getTime())
    expect(ogle.at.getTime()).toBe(bugun.exits.ogle.getTime() - dk(10))
    expect(buildReminderEvents(days, ayar({ exitWarning: false })).some((e) => e.kind === 'cikis')).toBe(false)
    const ogleKapali = buildReminderEvents(days, ayar({ targets: { ...DEFAULT_REMINDER_SETTINGS.targets, ogle: false } }))
    expect(ogleKapali.some((e) => e.kind === 'cikis' && e.id === 'ogle')).toBe(false)
  })
  it('bildirim metni', () => {
    const ev = buildReminderEvents(days, ayar()).find((e) => e.kind === 'cikis' && e.id === 'ogle')
    const t = reminderText(ev)
    expect(t.title).toBe('Öğle vaktinin çıkmasına 10 dk')
    expect(t.body).toBe('Çıkış saati: 15:24. Henüz kılmadıysan şimdi kıl.')
  })
  it('takvim: çıkış etkinliği son 10 dakikayı kapsar, alarm başında', () => {
    const ev = buildReminderEvents(days, ayar()).filter((e) => e.kind === 'cikis' && e.id === 'ogle').slice(0, 1)
    const ics = buildIcs(ev, { now: new Date(2026, 10, 22, 8) })
    expect(ics).toContain('SUMMARY:Öğle vaktinin çıkmasına 10 dk')
    expect(ics).toContain('TRIGGER:PT0M')
  })
})
