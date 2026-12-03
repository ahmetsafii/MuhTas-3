# Akıllı Röle Yazılımı (ESP32-C6)

Akıllı röle kartındaki ESP32-C6'nın yazılımıdır. Rölenin BLE üzerinden güvenli biçimde
açılıp kapanmasını sağlar ve ATM90E26 ile ölçülen enerji verilerini şifreli olarak yayınlar.

**Araç zinciri:** ESP-IDF (FreeRTOS), hedef `esp32c6`.

## Çalışma mantığı

### 1. Röle kontrolü (BLE GATT sunucusu)

Cihaz `RLY` adıyla reklam yapar ve `0x1234` servisini sunar:

| Karakteristik | UUID | Açıklama |
|---|---|---|
| AUTH | `0x5679` | Kimlik doğrulama. Doğrulanmadan gelen komutlar reddedilir. |
| COMMAND | `0x5678` | `0x01` röleyi açar, `0x00` kapatır. |

### 2. Enerji ölçümü ve şifreli yayın

Ayrı bir FreeRTOS görevi, ATM90E26'dan her saniye şu değerleri okur:
- gerilim
- akım
- aktif güç
- frekans

Bu dört `float` değer (16 bayt), mesaj sayacıyla birlikte **AES-128-CTR** ile şifrelenir ve
taramaya yanıt (scan response) paketinde üretici verisi olarak yayınlanır. HUB bu paketi
bağlantı kurmadan okur.

Üretici verisi paketinin yapısı (22 bayt):

| Bayt | 0–1 | 2–5 | 6–21 |
|---|---|---|---|
| İçerik | Şirket kimliği `0xFFFF` | Mesaj sayacı (büyük uçlu, CTR nonce'u) | Şifreli telemetri (V, I, P, f) |

Mesaj sayacı her pakette arttığı için aynı ölçüm bile her seferinde farklı bir şifreli veri üretir.

### 3. Kalibrasyon

ATM90E26'nın ölçüm ve kazanç yazmaçları `m90e26_init()` içinde ayarlanır:
- PLconst, başlangıç eşikleri
- Ugain, IgainL, IgainN, ofsetler
- CS1/CS2 sağlama toplamları

Koddaki kazanç değerleri şu an datasheet varsayılanlarıdır. Kartı farklı bir şönt veya bölücüyle
kullanırken bu değerler bilinen bir referans yüke göre ayarlanmalıdır.

## Pinler

| İşlev | GPIO |
|---|---|
| Röle sürme (aktif düşük) | 6 |
| ATM90E26 UART TX / RX (9600 baud, UART1) | 11 / 10 |

## Dosyalar

| Dosya | İçerik |
|---|---|
| `main/main.c` | GATT sunucusu, röle kontrolü, şifreli telemetri yayını |
| `main/m90e26.c` / `m90e26.h` | ATM90E26 UART sürücüsü ve kalibrasyon |

## Derleme

```bash
idf.py set-target esp32c6
idf.py build flash monitor
```

> `aes_key` bir **test anahtarıdır** (NIST AES-128 örnek anahtarı). Gerçek kullanımda değiştirilmelidir.

## Sürümler

- **v1 (Aralık 2025):** ESP32-S3 geliştirme kartında yazılan ilk prototip.
  Kimlik doğrulamalı GATT kontrolü vardı, enerji ölçümü yoktu.
- **v2 (Mayıs 2026):** Üretilen kart için ESP32-C6'ya geçildi.
  ATM90E26 sürücüsü ve AES-CTR şifreli telemetri eklendi.
