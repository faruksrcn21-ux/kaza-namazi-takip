# Kaza Namazı Takip

Kaza namazı borcunu hesaplayıp kıldıkça düşmeni sağlayan, telefona kurulabilen ücretsiz bir web uygulaması.

**Uygulamayı aç:** https://kaza-namazi-takip-uyg.vercel.app/

Telefonda linki açtıktan sonra tarayıcı menüsünden **"Ana Ekrana Ekle"** seçilirse uygulama gibi ikonla açılır ve internetsiz de çalışır.

## Ekran görüntüleri

| | Açık tema | Koyu tema |
|---|---|---|
| **Takip** | <img src="docs/ekran/takip-acik.png" width="260" alt="Takip ekranı, açık tema"> | <img src="docs/ekran/takip-koyu.png" width="260" alt="Takip ekranı, koyu tema"> |
| **Özet** | <img src="docs/ekran/ozet-acik.png" width="260" alt="Özet ekranı, açık tema"> | <img src="docs/ekran/ozet-koyu.png" width="260" alt="Özet ekranı, koyu tema"> |

<sub>Görüntülerdeki sayılar örnek veridir.</sub>

## Neler yapabilir

- **Borç hesabı:** Doğum tarihinden (ergenlik yaşı ve kadınlar için hayız/nifas günleri dahil) ya da bildiğin sayıdan başlangıç borcunu çıkarır.
- **Takip:** Sabah, öğle, ikindi, akşam, yatsı ve vitir için ayrı sayaç; toplu ekleme ve geri alma.
- **Bugün kartı ve özet:** Günlük kılınanlar, geçmiş grafiği, hedef ve tahmini bitiş süresi.
- **Namaz vakitleri:** Seçilen il için Diyanet yöntemiyle hesaplanır. Hiçbir vakit Diyanet'ten erken gösterilmez.
- **"Vakit çıkıyor" uyarısı:** Bir vaktin çıkmasına 10 dakika kala uyarır.
- **Hatırlatmalar:** Vakit bildirimleri ve telefon takvimine eklenebilen takvim dosyası (.ics).
- **Yedekleme:** Verileri dosyaya yedekleyip başka cihaza geri yükleme.
- **Paylaşım ve tema:** İlerlemeyi görsel olarak paylaşma; açık ve koyu tema.

## Gizlilik

Bütün veriler yalnızca senin telefonunda, tarayıcının deposunda tutulur. Hesap açılmaz, sunucuya veri gönderilmez.
Bu yüzden tarayıcı verisini silersen kayıtlar da silinir; düzenli yedek almanı öneririz.

## Bilinen sınırlar

- Vakitler hesaplamayla bulunur; Diyanet'in ilçe saatlerinden 1 dakika geç olabilir (erken olmaz).
- Bildirimler yalnızca uygulama açıkken ya da arka planda canlıyken gelir. Kesin hatırlatma için takvim dosyasını kullan.

## Geliştirme

Gereksinim: Node.js 18+

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # birim testleri (Vitest)
npm run build      # üretim derlemesi -> dist/
npm run preview    # derlemeyi http://localhost:4173 adresinde aç
npm run test:e2e   # uçtan uca testler (önce build + preview; Chrome gerekir)
```

Kullanılanlar: React 18, Vite 5, Tailwind CSS, vite-plugin-pwa, adhan (vakit hesabı).

Gereksinimler ve kararlar: [docs/GEREKSINIMLER.md](docs/GEREKSINIMLER.md), [PLANLAMA.txt](PLANLAMA.txt).
