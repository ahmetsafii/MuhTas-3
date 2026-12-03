# HUB Ağ Geçidi Yazılımı (ESP32-C6)

HUB kartındaki ESP32-C6'nın yazılımıdır. Sistemin merkezî ağ geçididir: uç birimleri BLE ile
dinler ve kontrol eder, verileri Wi-Fi/MQTT üzerinden sunucuya iletir.

**Araç zinciri:** ESP-IDF (FreeRTOS), hedef `esp32c6`.

## Görevleri

- **BLE GATT sunucusu (kurulum):** `0xAAAA` servisi üzerinden mobil uygulamadan Wi-Fi kurulumu yapılır.
  Doğrulama başarılı olunca bilgiler NVS'e yazılır ve cihaz yeniden başlayıp ağa bağlanır.
- **BLE gözlemci:** PIR sensörlerinin üretici kodu `0xFFFF` olan şifreli beacon'larını süzer.
  - En fazla 10 sensörü aynı anda takip eder (`MAX_BEACONS_TO_TRACK`).
  - "Hareket başladı" paketini hemen MQTT'ye iletir. Hareket sürerken gelen paketleri 10 saniye boyunca
    yalnızca önbellekte günceller (`ALARM_INTERVAL_MS`).
- **BLE istemci (röle kontrolü):** Sunucudan komut gelince taramayı durdurur ve rölenin `0x1234`
  servisine bağlanır. Önce kimlik doğrular (`0x5679`), sonra komutu yazar (`0x5678`).
  Yalnızca NVS'teki "güvenli liste"deki rölelerle konuşur.
- **İzleme (watchdog):** Güvenli listedeki bir röleden 60 saniye yayın gelmezse buluta
  "çevrimdışı" bilgisi gönderir.
- **Algılayıcılar:** HDC1080 ve BME688 ayrı bir FreeRTOS görevinde, I2C üzerinden 5 saniyede bir okunur.
  IAQ değeri Bosch BSEC ile hesaplanır.
- **Akustik alarm:** Teensy 4.0'dan SPI üzerinden gelen alarm etiketini ve ses verisini alır
  (ESP32-C6 SPI slave modundadır).

## BLE kurulum servisi (`0xAAAA`)

| Karakteristik | UUID | Özellik | Açıklama |
|---|---|---|---|
| AUTH | `0xFF01` | Write | Cihaz gizli anahtarı, kimlik doğrulama |
| WIFI_SSID | `0xFF02` | Write | Wi-Fi ağ adı (en fazla 32 bayt) |
| WIFI_PASS | `0xFF03` | Write | Wi-Fi şifresi (en fazla 64 bayt) |
| STATUS | `0xFF04` | Indicate/Notify | `0x01` bağlandı, `0x02` hata |

## MQTT konuları

| Konu | Yön |
|---|---|
| `hub/<seri>/telemetry/air_quality` | HUB → sunucu |
| `hub/<seri>/status` | HUB → sunucu |
| `hub/<seri>/command` | sunucu → HUB |
| `hub/<seri>/response` | HUB → sunucu |

## Pinler

| İşlev | GPIO |
|---|---|
| SPI SCLK / CS / MOSI / MISO (Teensy) | 2 / 3 / 22 / 23 |

## Dosyalar

| Dosya | İçerik |
|---|---|
| `main/gattc_gatts_coex.c` | Giriş noktası, görevlerin başlatılması, SPI ses alıcısı |
| `main/ble.c` | GATT sunucu, istemci, gözlemci, beacon kısıtlama ve watchdog |
| `main/wifi.c` | Wi-Fi STA bağlantısı |
| `main/mqtt.c` | MQTT istemcisi, komut işleme ve telemetri |
| `main/app_utils.c` | NVS: Wi-Fi bilgileri, gizli anahtar, sahiplik |
| `main/time_sync.c` | SNTP saat eşitleme |
| `components/sensors/` | HDC1080, BME688 ve I2C sürücüleri |
| `components/bsec/` | Bosch BSEC (repoya dahil değil, [README](components/bsec/README.md)) |

## Derleme

```bash
idf.py set-target esp32c6
idf.py build flash monitor
```

Derlemeden önce Bosch BSEC kütüphanesini `components/bsec/` klasörüne eklemeniz gerekir.
