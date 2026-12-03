# Teensy USB Mikrofon Kaydedici

Akustik model için veri toplamakta kullanılan yardımcı yazılımdır. Teensy 4.0'ı bilgisayara
**USB ses kartı** olarak tanıtır ve ICS-43434 I2S mikrofondan gelen sesi, yükseltilmiş hâlde iki
kanala (L/R) aktarır.

Böylece eğitim verisi, cihazın gerçekte kullanacağı mikrofon ve kazançla (`gain 10`) kaydedilmiş
olur. Bu sayede eğitim ile çalışma ortamı arasındaki fark azalır.

## Kullanım

1. Teensyduino'da *Tools → USB Type → Audio* seçin.
2. `teensy_usb_mic_recorder/teensy_usb_mic_recorder.ino` dosyasını yükleyin.
3. Bilgisayarda Teensy'yi ses girişi olarak seçip kayıt alın. Ardından kayıtları Edge Impulse'a yükleyin.
