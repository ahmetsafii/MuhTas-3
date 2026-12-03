# HUB Şarj Entegresi Testi (ESP32-C6)

HUB kartı üretildikten sonra **BQ24072** Li-ion şarj yönetim entegresini doğrulamak için yazılan
devreye alma (bring-up) testidir.

## Yaptığı iş

- Şarj kontrol pinlerini ayarlar: `CE` (GPIO 8) ve `TD` (GPIO 10).
- Her saniye entegrenin durum çıkışlarını okuyup seri porta yazar: `PGOOD` (GPIO 4) ve `CHG` (GPIO 5).
- Bu sayede adaptör takılı/çıkarılmışken ve pil şarj olurken kartın doğru davrandığı gözlenir.

## Derleme

```bash
idf.py set-target esp32c6
idf.py build flash monitor
```
