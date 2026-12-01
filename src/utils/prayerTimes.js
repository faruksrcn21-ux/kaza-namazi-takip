import {
  Coordinates,
  CalculationMethod,
  PrayerTimes,
  SunnahTimes,
  Madhab,
  Rounding
} from 'adhan'

const MINUTE = 60 * 1000
const roundUp = (d) => new Date(Math.ceil(d.getTime() / MINUTE) * MINUTE)
const roundNearest = (d) => new Date(Math.round(d.getTime() / MINUTE) * MINUTE)
const roundDown = (d) => new Date(Math.floor(d.getTime() / MINUTE) * MINUTE)

export { STORAGE_KEY_PRAYER_OFFSETS } from '../constants/storage'
export const KUSLUK_OFFSET_MIN = 50
export const EVVABIN_OFFSET_MIN = 20
export const VITIR_OFFSET_MIN = 30

const DEFAULT_OFFSETS = {
  sabah: 0,
  ogle: 0,
  ikindi: 0,
  aksam: 0,
  yatsi: 0,
  vitir: 0
}

export const normalizeOffsets = (raw) => {
  const out = { ...DEFAULT_OFFSETS }
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(DEFAULT_OFFSETS)) {
      const v = raw[key]
      out[key] = Number.isFinite(v) ? Math.max(-30, Math.min(30, Math.round(v))) : 0
    }
  }
  return out
}

const shiftMinutes = (date, minutes) =>
  new Date(date.getTime() + minutes * 60 * 1000)

const fmtTime = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '--:--'
  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Istanbul'
  }).format(date)
}

/**
 * Verilen konum + tarih için Diyanet (Turkey) vakitlerini hesaplar.
 * @param {{lat:number, lon:number}} coords
 * @param {Date} date
 * @param {Object} offsets - vakit başına dakika sapması
 * @returns {Object|null} vakit satırları + nafile (teheccüd/kuşluk/evvâbin)
 */
export const calculatePrayerTimes = (coords, date = new Date(), offsets = {}) => {
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lon)) {
    return null
  }
  const safe = normalizeOffsets(offsets)
  const coordinates = new Coordinates(coords.lat, coords.lon)
  const params = CalculationMethod.Turkey()
  // K-40: Diyanet takvimi ikindiyi ASR-I EVVEL (gölge = 1 boy) ile verir. Önceden
  // Madhab.Hanafi (asr-ı sânî, gölge = 2 boy) kullanılıyordu → ikindi kışın ~40,
  // yazın ~75 dk geç çıkıyordu. Resmî değerlerle test: prayerTimes.test.js
  params.madhab = Madhab.Shafi
  // K-41: Yuvarlamayı kütüphaneye bırakmıyoruz (varsayılan: en yakın dakika →
  // 15:24:15 "15:24" olur, Diyanet 15:25 der = vakit 1 dk ERKEN gösterilir).
  // Vakit girişleri YUKARI yuvarlanır: hiçbir vakit Diyanet'ten erken görünmez
  // (en çok 1 dk geç = güvenli taraf; akşam/iftar asla erken çıkmaz).
  // İSTİSNA sabah: aynı zamanda oruç imsakıdır, geç göstermek oruç için risklidir;
  // en yakın dakikada Diyanet'le birebir tutuyor → olduğu gibi kalır.
  params.rounding = Rounding.None

  const raw = new PrayerTimes(coordinates, date, params)
  const times = {
    fajr: roundNearest(raw.fajr),
    sunrise: roundUp(raw.sunrise),
    dhuhr: roundUp(raw.dhuhr),
    asr: roundUp(raw.asr),
    maghrib: roundUp(raw.maghrib),
    isha: roundUp(raw.isha)
  }
  const sunnah = new SunnahTimes(raw)

  const rows = [
    { id: 'sabah', name: 'Sabah', time: shiftMinutes(times.fajr, safe.sabah), offset: safe.sabah },
    { id: 'ogle', name: 'Öğle', time: shiftMinutes(times.dhuhr, safe.ogle), offset: safe.ogle },
    {
      id: 'ikindi',
      name: 'İkindi',
      time: shiftMinutes(times.asr, safe.ikindi),
      offset: safe.ikindi
    },
    {
      id: 'aksam',
      name: 'Akşam',
      time: shiftMinutes(times.maghrib, safe.aksam),
      offset: safe.aksam
    },
    { id: 'yatsi', name: 'Yatsı', time: shiftMinutes(times.isha, safe.yatsi), offset: safe.yatsi },
    {
      id: 'vitir',
      name: 'Vitir',
      time: shiftMinutes(shiftMinutes(times.isha, VITIR_OFFSET_MIN), safe.vitir),
      offset: safe.vitir,
      note: `Yatsı +${VITIR_OFFSET_MIN} dk`
    }
  ]

  // K-43: vakit ÇIKIŞLARI — girişin tersine AŞAĞI yuvarlanır (ikindi 15:24:15'te
  // giriyorsa öğle 15:24'te "çıktı" sayılır): sınır dakikasında namaza başlanmasın.
  // Sonraki vaktin sapması (offset) çıkışa da uygulanır. Sabah güneş doğuşunda biter.
  // `imsak` = BU günün sabahı → ÖNCEKİ günün yatsısının çıkışı.
  const exits = {
    sabah: roundDown(raw.sunrise),
    ogle: shiftMinutes(roundDown(raw.asr), safe.ikindi),
    ikindi: shiftMinutes(roundDown(raw.maghrib), safe.aksam),
    aksam: shiftMinutes(roundDown(raw.isha), safe.yatsi),
    imsak: shiftMinutes(roundDown(raw.fajr), safe.sabah)
  }

  return {
    exits,
    dateKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
    rows: rows.map((r) => ({ ...r, text: fmtTime(r.time) })),
    nafile: [
      {
        id: 'teheccud',
        name: 'Teheccüd',
        time: roundUp(sunnah.lastThirdOfTheNight),
        text: fmtTime(roundUp(sunnah.lastThirdOfTheNight)),
        note: 'Gecenin son üçte biri'
      },
      {
        id: 'kusluk',
        name: 'Kuşluk (Duhâ)',
        time: shiftMinutes(times.sunrise, KUSLUK_OFFSET_MIN),
        text: fmtTime(shiftMinutes(times.sunrise, KUSLUK_OFFSET_MIN)),
        note: `Güneş doğuşu +${KUSLUK_OFFSET_MIN} dk`
      },
      {
        id: 'evvabin',
        name: 'Evvâbin',
        time: shiftMinutes(times.maghrib, EVVABIN_OFFSET_MIN),
        text: fmtTime(shiftMinutes(times.maghrib, EVVABIN_OFFSET_MIN)),
        note: `Akşam +${EVVABIN_OFFSET_MIN} dk`
      }
    ]
  }
}
