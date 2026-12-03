# Röle Kartı Devreye Alma Testi (ESP32-C6)

Akıllı röle kartı üretildikten sonra röle sürme katının doğru çalıştığını görmek için yazılan
basit testtir. Test ettiği zincir: ESP32-C6 → PC817 optokuplör → MMBT2222A → SRD-03VDC-SL-C röle.

## Yaptığı iş

- Röleyi süren **GPIO 6**'yı çıkış olarak ayarlar.
- Röleyi her 2 saniyede bir açıp kapatır ve durumu seri porta yazar.

## Derleme

```bash
idf.py set-target esp32c6
idf.py build flash monitor
```
