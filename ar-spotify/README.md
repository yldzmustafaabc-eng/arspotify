# AR Müzik Odası

Mekân tasarımı dersi için AR projesi: telefonla yere yerleştirilen bir kapıdan sanal bir müzik odasına girilir, odada havada süzülen Spotify ekranları el jestleriyle kontrol edilir.

## Klasörler

| Yol | İçerik |
|---|---|
| `index.html` | Giriş sayfası |
| `jest-test/` | Jest test sayfası (`index.html`) ve jest motoru (`gestures.js`) |
| `assets/modeller/` | `muzik_odasi.glb` (oda, gerçek ölçülü, sıfır noktası kapı eşiği), `kalp_3d.glb` (favori kalbi) |
| `assets/ekranlar/` | Havada süzülen ekranların görselleri |
| `assets/arayuz/` | Spotify arayüzü için orijinal PNG/SVG parçaları |

## Jestler

| # | Jest | İşlev |
|---|---|---|
| 1 | Anahtar çevirme | Sistemi aç |
| 2 | Sağa / sola kaydırma | Sonraki / önceki şarkıyı seç |
| 3 | Yumruk + yukarı fırlatma | Seçili şarkıyı çal / devam ettir |
| 4 | Yakala ve yavaşça kaldır | Durdur |
| 5 | Çift dokunma | Favorile (3D kalp) |
| 6 | Başparmak aşağı (1 sn) | Favoriden çıkar |
| 7 | Avuç yukarı / aşağı | Sesi aç / kıs |
| 8 | Kapıyı kapatır gibi kendine çekme | Deneyimi kapat |

## Teknik

- El takibi: Google MediaPipe Hand Landmarker (tarayıcıda, cihaz üzerinde çalışır)
- Yayın: GitHub Pages (kamera için HTTPS gerekir)
