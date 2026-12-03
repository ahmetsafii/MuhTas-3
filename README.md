# MuhTas-3: IoT Tabanlı Akıllı Ev Güvenlik ve Enerji İzleme Sistemi

Kocaeli Üniversitesi Elektronik ve Haberleşme Mühendisliği bitirme çalışması:
**"IoT Tabanlı Akıllı Konutlarda Bulut Destekli Denetim ve Mobil Takip Sistemi Geliştirilmesi"**.
Tez metni: [`docs/MuhTas-3_Bitirme_Tezi.pdf`](docs/MuhTas-3_Bitirme_Tezi.pdf)

Bu repoda uçtan uca tasarladığım modüler akıllı ev ekosisteminin tüm parçaları yer alıyor:
- özgün baskı devre kartları,
- üç farklı mikrodenetleyici ailesi için gömülü yazılım,
- cihaz üzerinde çalışan bir TinyML akustik olay algılama modeli,
- şifreli BLE haberleşmesi,
- mobil uygulama ve web yönetici paneli.

```
 ┌───────────────────┐   şifreli BLE beacon     ┌────────────────────────────────┐
 │  PIR sensörü      │ ───────────────────────▶ │  HUB (ağ geçidi)               │   Wi-Fi / MQTT   ┌──────────┐      ┌───────────────┐
 │  nRF52832, ~3 µA  │                          │  ESP32-C6 + Teensy 4.0         │ ───────────────▶ │  Sunucu  │ ◀──▶ │ Mobil uygulama│
 └───────────────────┘                          │  BME688 · HDC1080 · I2S mikrofon│                  │ Node.js  │      │ Yönetici paneli│
 ┌───────────────────┐   BLE GATT (şifreli)     │  BQ24072 Li-ion yedek besleme  │                  │ MySQL    │      └───────────────┘
 │  Akıllı röle      │ ◀──────────────────────▶ │                                │                  └──────────┘
 │  ESP32-C6 +       │                          └────────────────────────────────┘
 │  ATM90E26 ölçüm   │
 └───────────────────┘
```

## Öne çıkanlar

- **Ultra düşük güçlü hareket sensörü:** nRF52832 *System OFF* modunda bekler. Onu yalnızca
  nano-güç PIR analog ön katı (TI TIDA-00489 tabanlı) uyandırır. Bekleme akımı yaklaşık 3 µA
  olduğundan sensör tek bir CR2032 pille yıllarca çalışabilir.
- **Cihaz üstü yapay zekâ:** Teensy 4.0 üzerinde 6 sınıflı akustik olay sınıflandırıcı çalışır.
  - Sınıflar: cam kırılması, silah sesi, bebek ağlaması, matkap, ayak sesi ve arka plan.
  - Yöntem: MFE öznitelikleri ve INT8 1B-CNN (Edge Impulse), 44,1 kHz örnekleme.
  - Başarım: **%85,4 doğrulama doğruluğu**, **yaklaşık 7 ms çıkarım süresi**, **12,8 KB RAM**.
- **Güvenli BLE:**
  - PIR sensörü, rastgele nonce ile AES-CBC şifreli üretici verisi (beacon) yayınlar (PSA Crypto).
  - Röle telemetrisi AES-CTR ile şifrelenir; röle komutları kimlik doğrulaması ister.
  - HUB'ın Wi-Fi kurulumu, yetkilendirmeli bir GATT servisi üzerinden yapılır.
- **Ağ geçidi yazılımı:** ESP32-C6 aynı anda GATT sunucu, istemci ve gözlemci rolündedir.
  - Hareket olaylarını 10 saniyelik kısıtlamayla iletir.
  - Röleler için 60 saniyelik çevrimdışı izleme (watchdog) yapar.
  - BME688 IAQ değerini Bosch BSEC ile hesaplar.
- **Galvanik izolasyonlu enerji ölçümü:** Röle kartında ATM90E26 ölçüm entegresi kullanılır. Ölçüm tarafı,
  ISO6520/ISO6521 dijital izolatörler ve B0505 yalıtımlı DC-DC çevirici ile mantık tarafından ayrılır.

## Repo yapısı

| Klasör | Açıklama | Araç zinciri |
|---|---|---|
| [`hardware/`](hardware) | HUB, PIR sensörü ve akıllı röle kartları ile özel kütüphane | KiCad 9 |
| [`firmware/hub-gateway-esp32c6`](firmware/hub-gateway-esp32c6) | HUB ağ geçidi: BLE, Wi-Fi, MQTT, algılayıcılar | ESP-IDF (FreeRTOS) |
| [`firmware/smart-relay-esp32c6`](firmware/smart-relay-esp32c6) | Röle kontrolü ve enerji ölçümü | ESP-IDF |
| [`firmware/pir-sensor-nrf52832`](firmware/pir-sensor-nrf52832) | Olay güdümlü, şifreli BLE beacon | nRF Connect SDK (Zephyr) |
| [`firmware/acoustic-ai-teensy40`](firmware/acoustic-ai-teensy40) | Gerçek zamanlı akustik olay algılama ve Edge Impulse modeli | Arduino / Teensyduino |
| [`firmware/teensy-usb-mic-recorder`](firmware/teensy-usb-mic-recorder) | Veri seti toplamak için I2S mikrofonu USB ses kartı olarak aktarır | Arduino / Teensyduino |
| [`firmware/hub-charger-test-esp32c6`](firmware/hub-charger-test-esp32c6) | BQ24072 şarj entegresi devreye alma testi | ESP-IDF |
| [`firmware/smart-relay-gpio-test-esp32c6`](firmware/smart-relay-gpio-test-esp32c6) | Röle kartı devreye alma testi (röle aç/kapa) | ESP-IDF |
| [`app/mobile-app`](app/mobile-app) | iOS/Android uygulaması | React Native (Expo) |
| [`app/admin-panel`](app/admin-panel) | Web yönetici paneli | React + Vite |
| [`docs/`](docs) | Bitirme tezi | — |

Her klasörde, o projenin ayrıntılarını ve nasıl derleneceğini anlatan ayrı bir README var.

## Sürüm geçmişi

Projenin bütün gelişimi git geçmişinde duruyor. Commit'ler, dosyaların gerçek değiştirilme
tarihlerini taşıyor.

| Etiket | Kilometre taşı |
|---|---|
| [`hw-v1.0`](../../tree/hw-v1.0/hardware/prototype-v1.0) | İlk prototip: üç devre tek bir KiCad projesinde |
| [`hw-v1.1`](../../tree/hw-v1.1/hardware) | Üç ayrı karta bölünme ve özel bileşen kütüphanesi |
| [`hw-v1.2`](../../tree/hw-v1.2/hardware) | Üretilen revizyon: izolasyonlu röle, güncellenmiş HUB |
| [`v1.0`](../../tree/v1.0) | Tez teslim sürümü |

Commit geçmişinde ayrıca şu gelişimler izlenebilir:
- HUB ağ geçidi yazılımının v1'den v2'ye geçişi
- Röle yazılımının S3 prototipinden ATM90E26 ölçümlü v2'ye geçişi
- PIR yazılımının System OFF ve şifreli beacon yapısına geçişi
- Akustik modelin 1.0.2 → 1.0.5 sürümleri

## Güvenlik notları

- Yazılımlardaki AES anahtarları **demo/test anahtarlarıdır**. Gerçek kullanımda cihaz başına
  farklı anahtarlarla değiştirilmelidir.
- Wi-Fi bilgileri çalışma anında BLE ile kurulur. `wifi.h` içindeki değerler sadece yer tutucudur.
- `google-services.json` (Firebase) ve Bosch BSEC kütüphanesi repoya eklenmemiştir.

## Yazar

**Mushab Ahmet Muhammet Safi**, Kocaeli Üniversitesi, Elektronik ve Haberleşme Mühendisliği, 2026.
Danışman: Doç. Dr. Oğuzhan Karahan.
