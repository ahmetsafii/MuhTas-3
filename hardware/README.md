# Donanım

Bütün kartlar KiCad 9 ile tasarlanmıştır. Her kart klasöründe şunlar bulunur:
- şematik (`.kicad_sch`)
- PCB (`.kicad_pcb`)
- üretim çıktıları (`gerber/`)

| Kart | Klasör | Ana bileşenler |
|---|---|---|
| **HUB (ağ geçidi)** | [`hub/`](hub) | ESP32-C6-WROOM-1, Teensy 4.0, BME688, HDC1080, ICS-43434 I2S MEMS mikrofon, BQ24072 Li-ion şarj, USB-C |
| **PIR hareket sensörü** | [`pir-sensor/`](pir-sensor) | Raytac MDBT42Q (nRF52832), PIR algılayıcı, nano-güç yükselteç ve karşılaştırıcı (TI TIDA-00489 tabanlı), CR2032 |
| **Akıllı röle** | [`smart-relay/`](smart-relay) | ESP32-C6, ATM90E26 enerji ölçüm entegresi, ISO6520/ISO6521 dijital izolatör, B0505 yalıtımlı DC-DC, HLK-5M05 AC-DC, SRD-03VDC-SL-C röle |
| **Kütüphane** | [`libraries/MuhTas-3`](libraries/MuhTas-3) | Özel semboller, footprint'ler ve 3D modeller |

## Kartlar

### HUB
Sistemin hem haberleşme ağ geçidi hem de algılama birimidir.
- ESP32-C6 BLE, Wi-Fi ve MQTT tarafını yönetir.
- Teensy 4.0 akustik analizi yapar ve SPI üzerinden ESP32-C6'ya bağlanır.
- BQ24072 sayesinde kart şebeke kesildiğinde pille çalışmaya devam eder.

### PIR sensörü
- PIR çıkışı nano-güç yükselteç ve karşılaştırıcı katmanından geçer ve lojik bir kesme sinyaline dönüşür.
- nRF52832 yalnızca gerçek bir hareket olduğunda uyanır.
- Bekleme durumunda kartın tamamı yaklaşık 3 µA çeker.

### Akıllı röle
Şebeke tarafı ile mantık tarafı iki ayrı toprakla tamamen yalıtılmıştır:
- **Besleme:** HLK-5M05 → B0505LS-1WR3 → TLV62569 (3,3 V).
- **Röle sürme:** PC817 optokuplör ve MMBT2222A transistör ile yapılır; röle bobininde flyback diyot vardır.
- **Ölçüm:** ATM90E26 gerilimi dirençli bölücüyle, akımı şönt dirençle ölçer.

## Açarken

1. İlgili klasördeki `.kicad_pro` dosyasını açın.
   Proje kütüphane tabloları (`sym-lib-table`, `fp-lib-table`) `../libraries/MuhTas-3` yolunu gösterdiği için ek bir ayar gerekmez.
2. Özel 3D modellerin görünmesi için KiCad'de *Tercihler → Yolları Yapılandır* menüsünden
   `MUHTAS_3` değişkenini `hardware/libraries/MuhTas-3/3D-models` klasörüne yönlendirin.

## Sürümler

- **v1.0** ([`hw-v1.0`](../../../tree/hw-v1.0/hardware/prototype-v1.0)): üç devre tek projede.
- **v1.1** ([`hw-v1.1`](../../../tree/hw-v1.1/hardware)): üç ayrı karta bölündü.
- **v1.2** ([`hw-v1.2`](../../../tree/hw-v1.2/hardware)): röle ve HUB revize edildi; tezdeki üretilmiş kartlar bu sürümdür.
