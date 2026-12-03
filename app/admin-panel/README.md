# VitalHome Yönetici Paneli

Ekosistemin genel yönetimi için geliştirilmiş web panelidir. Normal kullanıcı oturumundan ayrı,
özel bir yönetici yetkilendirmesiyle korunur.

**Teknolojiler:** React 19, Vite, TypeScript, Tailwind CSS 4, React Router 7, Axios,
`react19-simple-maps`, `lucide-react`.

## Sayfalar

| Sayfa | İşlev |
|---|---|
| **Dashboard** | Sistem özeti ve satış haritası |
| **User Management** | Kayıtlı kullanıcılar ve abonelik durumları |
| **Device Fleet** | Bütün cihazlar (sahipli / stokta), çevrimiçi durumu, son görülme zamanı, yeni cihaz kaydı |
| **AI Reports** | Akustik model olayları ve yanlış pozitif bildirimleri |
| **Support** | Kullanıcıların açtığı destek taleplerini yanıtlama |

## Çalıştırma

```bash
npm install
npm run dev      # geliştirme sunucusu
npm run build    # üretim derlemesi (dist/)
```

API adresi `src/api/apiClient.ts` içindeki `BASE_URL` ile ayarlanır.
