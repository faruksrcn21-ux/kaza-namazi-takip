import { describe, expect, it } from 'vitest'
import { calculatePrayerTimes } from './prayerTimes'

// NFR-08 / K-40: Diyanet'in resmî sitesindeki değerler (namazvakitleri.diyanet.gov.tr,
// 22.11.2026'da okundu). Uygulama aynı il koordinatlarıyla (cities.js) ±2 dk içinde olmalı.
const DIYANET = {
  'İstanbul': { c: { lat: 41.01, lon: 28.98 },
    '2026-11-22': { sabah: '06:23', ogle: '12:55', ikindi: '15:25', aksam: '17:48', yatsi: '19:12' },
    '2026-06-21': { sabah: '03:24', ogle: '13:11', ikindi: '17:11', aksam: '20:47', yatsi: '22:38' } },
  'Ankara': { c: { lat: 39.93, lon: 32.86 },
    '2026-11-22': { sabah: '06:06', ogle: '12:40', ikindi: '15:12', aksam: '17:35', yatsi: '18:58' },
    '2026-06-21': { sabah: '03:17', ogle: '12:55', ikindi: '16:53', aksam: '20:28', yatsi: '22:15' } },
  'İzmir': { c: { lat: 38.42, lon: 27.14 },
    '2026-11-22': { sabah: '06:28', ogle: '13:02', ikindi: '15:39', aksam: '18:02', yatsi: '19:22' },
    '2026-06-21': { sabah: '03:50', ogle: '13:18', ikindi: '17:12', aksam: '20:46', yatsi: '22:28' } },
}
const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }

describe('vakitler Diyanet takvimiyle ±2 dk (NFR-08)', () => {
  for (const [sehir, v] of Object.entries(DIYANET)) {
    for (const tarih of ['2026-11-22', '2026-06-21']) {
      it(`${sehir} ${tarih}`, () => {
        const [y, m, d] = tarih.split('-').map(Number)
        const data = calculatePrayerTimes(v.c, new Date(y, m - 1, d, 12), {})
        for (const [id, beklenen] of Object.entries(v[tarih])) {
          const row = data.rows.find((r) => r.id === id)
          const fark = Math.abs(toMin(row.text) - toMin(beklenen))
          expect(fark, `${id}: uygulama ${row.text}, Diyanet ${beklenen}`).toBeLessThanOrEqual(2)
        }
      })
    }
  }
  // K-41: vakit girişi Diyanet'ten ASLA erken gösterilmez (en çok 1 dk geç).
  // Sabah = imsak: oruç için geç de riskli → ±0 beklenir (en yakın dakika).
  for (const [sehir, v] of Object.entries(DIYANET)) {
    for (const tarih of ['2026-11-22', '2026-06-21']) {
      it(`${sehir} ${tarih}: hiçbir vakit Diyanet'ten erken değil`, () => {
        const [y, m, d] = tarih.split('-').map(Number)
        const data = calculatePrayerTimes(v.c, new Date(y, m - 1, d, 12), {})
        for (const [id, beklenen] of Object.entries(v[tarih])) {
          const fark = toMin(data.rows.find((r) => r.id === id).text) - toMin(beklenen)
          const mesaj = `${id}: fark ${fark} dk`
          if (id === 'sabah') expect(fark, mesaj).toBe(0)
          else {
            expect(fark, mesaj).toBeGreaterThanOrEqual(0)
            expect(fark, mesaj).toBeLessThanOrEqual(1)
          }
        }
      })
    }
  }
  it('akşam (iftar) 6/6 Diyanet ile birebir', () => {
    for (const v of Object.values(DIYANET)) {
      for (const tarih of ['2026-11-22', '2026-06-21']) {
        const [y, m, d] = tarih.split('-').map(Number)
        const data = calculatePrayerTimes(v.c, new Date(y, m - 1, d, 12), {})
        expect(data.rows.find((r) => r.id === 'aksam').text).toBe(v[tarih].aksam)
      }
    }
  })
  it('ikindi asr-ı evvel: Hanefi asr-ı sânî değil (eski hata, ~40 dk geç)', () => {
    const data = calculatePrayerTimes(DIYANET['İstanbul'].c, new Date(2026, 10, 22, 12), {})
    expect(data.rows.find((r) => r.id === 'ikindi').text).not.toBe('16:03')
  })
})
