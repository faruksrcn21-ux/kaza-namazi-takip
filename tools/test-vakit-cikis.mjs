// K-43 uçtan uca: "vaktin çıkmasına 10 dk" şeridi (son / kritik / geçiş) ve çıkış bildirimi.
// Önkoşul: `npm run build && npm run preview` (localhost:4173).
// İsteğe bağlı: node tools/test-vakit-cikis.mjs <ekran-goruntusu-klasoru>
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Rounding } from 'adhan'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const ORIGIN = 'http://localhost:4173'
const URL = ORIGIN + '/'
const PORT = 9231
const WORK = join(process.env.TEMP, 'kaza-cikis-' + process.pid)
const SHOTS = process.argv[2] || null
mkdirSync(WORK, { recursive: true })
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--no-first-run',
  '--no-default-browser-check', '--disable-gpu', '--user-data-dir=' + join(WORK, 'profil'), 'about:blank'], { stdio: 'ignore' })

let ws, msgId = 0
const pending = new Map()
const send = (method, params = {}) => {
  const id = ++msgId
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((res, rej) => pending.set(id, { res, rej }))
}
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true })
  if (r.exceptionDetails) throw new Error('JS hatasi: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text))
  return r.result.value
}
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  ->  ' + detail : ''}`)
  if (!pass) process.exitCode = 1
}
const waitReady = async (ms = 15000) => {
  for (let i = 0; i < ms / 250; i++) {
    try {
      if (await evaluate(`document.readyState === 'complete' && !!document.getElementById('root')?.children.length`)) return true
    } catch { /* gezinme sırasında bağlam değişebilir */ }
    await sleep(250)
  }
  throw new Error('Sayfa hazir olmadi')
}
const go = async (url) => { await send('Page.navigate', { url }); await sleep(300); await waitReady(); await sleep(500) }
const banner = () => evaluate(`document.querySelector('[data-testid="vakit-cikis"]')?.textContent || ''`)
const shot = async (name) => {
  if (!SHOTS) return
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(SHOTS, name + '.png'), Buffer.from(data, 'base64'))
}

// Sayfa saatini belirli bir ana sabitler (uygulama yüklenmeden önce)
let clockId = null
const setClock = async (target) => {
  if (clockId) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clockId })
  const offsetMs = target.getTime() - Date.now()
  ;({ identifier: clockId } = await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const Real = Date, OFFSET = ${offsetMs};
      class FakeDate extends Real {
        constructor(...a) { if (a.length === 0) super(Real.now() + OFFSET); else super(...a) }
        static now() { return Real.now() + OFFSET }
      }
      window.Date = FakeDate;
    })()`
  }))
}

// Konya, bugün: öğlenin çıkışı = ikindinin HAM saati AŞAĞI yuvarlanmış (uygulamadan bağımsız hesap)
const MIN = 60 * 1000
const params = CalculationMethod.Turkey()
params.madhab = Madhab.Shafi
params.rounding = Rounding.None
const today = new Date(); today.setHours(12, 0, 0, 0)
const raw = new PrayerTimes(new Coordinates(37.87, 32.48), today, params)
const ogleCikis = new Date(Math.floor(raw.asr.getTime() / MIN) * MIN)
const ikindiGiris = new Date(Math.ceil(raw.asr.getTime() / MIN) * MIN)
const hm = (d) => new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(d)

try {
  let target
  for (let i = 0; i < 40 && !target; i++) {
    try { target = await (await fetch(`http://localhost:${PORT}/json/new?about:blank`, { method: 'PUT' })).json() } catch { await sleep(250) }
  }
  if (!target) throw new Error('Chrome acilamadi')
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result) }
  }
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable')
  await send('Network.setCacheDisabled', { cacheDisabled: true })
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
  await send('Browser.setPermission', { permission: { name: 'notifications' }, setting: 'granted', origin: ORIGIN })

  console.log(`Konya bugun: ogle cikisi ${hm(ogleCikis)}, ikindi girisi ${hm(ikindiGiris)}`)

  await go(URL)
  await evaluate(`(() => {
    localStorage.clear();
    localStorage.setItem('kaza-namazi-takip-onboarding-v1', 'true');
    localStorage.setItem('kaza-namazi-takip-baslangic-v1', '600');
    localStorage.setItem('kaza-namazi-takip-v1', JSON.stringify({sabah:100,ogle:100,ikindi:100,aksam:100,yatsi:100,vitir:100}));
    localStorage.setItem('kaza-namazi-takip-konum-v1', JSON.stringify({source:'city',city:'Konya',lat:37.87,lon:32.48}));
    localStorage.setItem('kaza-namazi-takip-tema', '"dark"');
    localStorage.setItem('kaza-namazi-takip-dogum-sorma', '1');
    localStorage.setItem('kaza-namazi-takip-yukle-kapatildi', String(Date.now()));
    return true })()`)

  // 1) 11 dk kala: şerit yok
  await setClock(new Date(ogleCikis.getTime() - 11 * MIN))
  await go(URL)
  check('11 dk kala serit yok', (await banner()) === '', await banner())

  // 2) 7 dk kala: altın şerit, "7 dk"
  await setClock(new Date(ogleCikis.getTime() - 7 * MIN + 5000))
  await go(URL)
  let b = await banner()
  check('7 dk kala serit', b.includes('Öğle vaktinin çıkmasına 7 dk') && b.includes(hm(ogleCikis)), b)
  check('serit role=alert', await evaluate(`document.querySelector('[data-testid="vakit-cikis"]')?.getAttribute('role')`) === 'alert')
  await shot('1-son-10dk-koyu')
  await evaluate(`localStorage.setItem('kaza-namazi-takip-tema', '"light"'); true`)
  await go(URL)
  await shot('2-son-10dk-acik')
  await evaluate(`localStorage.setItem('kaza-namazi-takip-tema', '"dark"'); true`)

  // 3) 2 dk kala: kırmızı, "çıkmak üzere"
  await setClock(new Date(ogleCikis.getTime() - 2 * MIN + 5000))
  await go(URL)
  b = await banner()
  check('2 dk kala kritik serit', b.includes('Öğle vakti çıkmak üzere') && b.includes('Son 2 dk'), b)
  await shot('3-kritik-koyu')

  // 4) Çıkış ile ikindi girişi arası (ham saniye varsa 1 dk'lık boşluk)
  if (ikindiGiris > ogleCikis) {
    await setClock(new Date(ogleCikis.getTime() + 10 * 1000))
    await go(URL)
    b = await banner()
    check('Gecis: ogle cikti, ikindiyi bekle', b.includes('Öğle vakti çıktı') && b.includes(hm(ikindiGiris)), b)
    await shot('4-gecis-koyu')
  } else {
    console.log('(bugun ikindi tam dakikada; gecis araligi yok)')
  }

  // 5) İkindi girince şerit yok
  await setClock(new Date(ikindiGiris.getTime() + 5000))
  await go(URL)
  check('Ikindi girince serit yok', (await banner()) === '', await banner())

  // 6) Bildirim: çıkıştan 10 dk 20 sn önce → ~20 sn içinde "Öğle vaktinin çıkmasına 10 dk"
  await setClock(new Date(ogleCikis.getTime() - 10 * MIN - 20 * 1000))
  await go(URL)
  await evaluate(`(async () => {
    const reg = await navigator.serviceWorker.ready;
    (await reg.getNotifications()).forEach(n => n.close());
    localStorage.setItem('kaza-namazi-takip-bildirim-v1', JSON.stringify({ enabled: true, leadMinutes: 0 }));
    return true })()`)
  await go(URL)
  let fired = []
  for (let i = 0; i < 30 && !fired.some((n) => n.t.includes('çıkmasına')); i++) {
    await sleep(2000)
    fired = await evaluate(`navigator.serviceWorker.ready.then(r => r.getNotifications()).then(l => l.map(n => ({ t: n.title, b: n.body, d: n.data })))`)
  }
  const n = fired.find((x) => x.t === 'Öğle vaktinin çıkmasına 10 dk')
  check('Cikis bildirimi geldi', !!n, JSON.stringify(fired))
  check('Bildirim metni ve karta yonlendirme', !!n && n.b === `Çıkış saati: ${hm(ogleCikis)}. Henüz kılmadıysan şimdi kıl.` && n.d?.prayerId === 'ogle', JSON.stringify(n))
} catch (err) {
  console.error('HATA', err?.message || err)
  process.exitCode = 1
} finally {
  const passed = results.filter((r) => r.pass).length
  console.log(`\n=== ${passed}/${results.length} test gecti ===`)
  try { ws?.close() } catch {}
  try { chrome.kill() } catch {}
  await sleep(800)
  try { rmSync(WORK, { recursive: true, force: true, maxRetries: 3 }) } catch {}
  process.exit(process.exitCode || 0)
}
