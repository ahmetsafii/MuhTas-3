# VitalHome Mobil Uygulaması

Son kullanıcının sistemi yönettiği, iOS ve Android için tek kod tabanıyla geliştirilmiş mobil uygulamadır.

**Teknolojiler:** React Native 0.83, Expo 55 (expo-router), TypeScript, `react-native-ble-manager`,
`mqtt` (WebSocket), Firebase (Google ile giriş, FCM bildirimleri), Stripe.

## Ekranlar

| Ekran | İşlev |
|---|---|
| **Ana Sayfa** | Anlık sıcaklık, nem, CO₂, VOC ve IAQ göstergeleri; röle düğmeleri; günlük ve aylık enerji tüketimi |
| **Cihazlar** | Oda bazlı cihaz listesi, yeni cihaz ekleme, cihaz ayrıntıları ve tüketim geçmişi |
| **Güvenlik** | Sistemi kurma/devreden çıkarma; hareket ve ses sınıflandırma bildirimlerini açıp kapama; ihlal geçmişi |
| **Rutinler** | Röle otomasyonları ("x saat sonra aç/kapat", "belirli saatte aç/kapat"); HUB pili, enerji ve IAQ için eşik uyarıları |
| **Profil** | Hesap türü (standart/premium), destek talebi, uygulama geri bildirimi |

## Öne çıkan akışlar

- **HUB kurulumu:** Uygulama HUB'a BLE ile bağlanır.
  Önce kimlik doğrular (`0xFF01`), sonra Wi-Fi bilgilerini yazar (`0xFF02`, `0xFF03`).
  Kurulumun sonucunu durum karakteristiğinden (`0xFF04`) dinler.
- **Canlı veri:** Telemetri, `wss://` üzerinden MQTT ile anlık alınır.
- **Premium:** Enerji ölçümü ve rutinler premium özelliklerdir.
  - Ödemeler Stripe ile, kart verisi sunucuda tutulmadan alınır.
  - Abonelik durumu sunucuda Stripe webhook'larıyla güncellenir.

## Çalıştırma

```bash
npm install
npx expo run:android   # veya: npx expo run:ios
```

> Firebase için kendi `google-services.json` dosyanızı proje kök dizinine eklemeniz gerekir.
> Bu dosya repoya dahil değildir.
