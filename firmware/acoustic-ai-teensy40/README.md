# Akustik Olay Algılama (Teensy 4.0)

HUB kartındaki Teensy 4.0'ın yazılımıdır. Ortam seslerini ICS-43434 I2S mikrofondan dinler ve
Edge Impulse ile eğitilmiş bir modelle buluta hiç ses göndermeden, gerçek zamanlı olarak sınıflandırır.

**Araç zinciri:** Arduino IDE ve Teensyduino.

## Model

| Özellik | Değer |
|---|---|
| Sınıflar | bebek ağlaması, arka plan, matkap, ayak sesi, cam kırılması, silah sesi |
| Veri | UrbanSound8K ve ESC-50 seçkisi (%80 eğitim, %20 test) |
| Öznitelik | MFE: 32 filtre, FFT 512, çerçeve 0,02 s, adım 0,01 s, gürültü tabanı −52 dB |
| Ağ | 1B-CNN (8 filtre, çekirdek 3, dropout 0,25), INT8 nicemleme |
| Başarım | %85,4 doğruluk, 0,42 kayıp |
| Kaynak kullanımı | 12,8 KB tepe RAM, 41,8 KB flash, yaklaşık 7 ms çıkarım |

Model, Edge Impulse'tan Arduino kütüphanesi olarak dışa aktarıldı:
[`VitalHome_inferencing/`](VitalHome_inferencing) (v1.0.5).

## Çalışma akışı

1. I2S mikrofondan **44,1 kHz** ile ses alınır. Model de aynı frekansta eğitildiği için yeniden örnekleme gerekmez.
2. Sinyal yazılımsal yükselteçle güçlendirilir (`gain 10`, eğitim verisindeki kazançla aynıdır).
3. Kuyruktan 128 örneklik bloklar okunur ve 1 saniyelik (44.100 örnek) bir pencere doldurulur.
4. Pencere dolunca `run_classifier()` ile çıkarım yapılır.
5. Sınıf eşiği aşılırsa alarm etiketi ve ses verisi **SPI** (4 MHz) üzerinden ESP32-C6'ya gönderilir.

Yanlış alarmı azaltmak için iki önlem vardır:
- **Sınıf bazlı eşikler:** %80, ayak sesi için %95.
- **Bekleme süresi:** her sınıf için 30 saniye.
- **Ayak sesi:** art arda 3 pencere görülmeden alarm vermez.

## Kurulum

1. `VitalHome_inferencing` klasörünü Arduino `libraries/` klasörüne kopyalayın.
2. `acoustic_ai_teensy40/acoustic_ai_teensy40.ino` dosyasını açın. Kart olarak *Teensy 4.0* seçin.
3. Derleyip yükleyin.

## Model sürümleri

Model 1.0.2 → 1.0.5 arasında yeniden eğitildi. Her sürüm commit geçmişinde ayrı bir commit olarak duruyor.
