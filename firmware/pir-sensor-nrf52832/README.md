# PIR Hareket Sensörü Yazılımı (nRF52832)

Tek bir CR2032 pille yıllarca çalışacak şekilde tasarlanmış hareket sensörünün yazılımıdır.
Sürekli bağlantı kurmak yerine olay güdümlü çalışır: sadece hareket olduğunda uyanır, kısa bir
şifreli beacon yayınlar ve tekrar en derin uykuya döner.

**Araç zinciri:** nRF Connect SDK (Zephyr RTOS). Kart: Raytac MDBT42Q (nRF52832).

## Çalışma akışı

1. Açılışta `hwinfo_get_reset_cause()` ile cihazın neden uyandığına bakılır.
2. **İlk açılış veya sistem sıfırlaması:** Hiçbir RF işlemi yapılmaz.
   - PIR çıkışının bağlı olduğu **P0.29** aktif-yüksek uyandırma kaynağı olarak ayarlanır.
   - Ardından `sys_poweroff()` ile *System OFF* moduna geçilir. Bu modda çip yaklaşık 1 µA çeker.
3. **Hareketle uyanma:** Analog karşılaştırıcıdan gelen sinyal çipi uyandırır.
   - `psa_generate_random()` ile 8 baytlık rastgele bir nonce üretilir.
   - Donanım seri numarası (`hwinfo_get_device_id()`) 128 bitlik anahtarla **AES-CBC** kullanılarak
     şifrelenir. İşlemler PSA Crypto API ile yapılır.
   - Paket **1 saniye** yayınlanır, BLE kapatılır ve cihaz tekrar *System OFF* moduna döner.

## Beacon paketi (27 bayt, üretici verisi)

| Bayt | 0–1 | 2–9 | 10–25 | 26 |
|---|---|---|---|---|
| İçerik | Şirket kimliği `0xFFFF` | Rastgele nonce | Şifreli seri numarası | Durum (`0x01` = hareket) |

Her harekette nonce değiştiği için paketler bayt düzeyinde hep farklıdır. Böylece kaydedilip
yeniden gönderilen paketler (replay) ve cihaz taklidi zorlaşır.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `src/main.c` | Uyanma mantığı, şifreleme, beacon yayını, System OFF |
| `src/retained.c` / `retained.h` | Uyku boyunca korunan bellek bölgesi |
| `prj.conf` | Zephyr yapılandırması (BLE, PSA Crypto, POWEROFF, RTT log) |

## Derleme

```bash
west build -b <nrf52832_kartiniz>
west flash
```

> `g_my_secret_key` bir **demo anahtarıdır**. Gerçek kullanımda değiştirilmelidir.
