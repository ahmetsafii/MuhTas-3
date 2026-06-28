# Bosch BSEC kütüphanesi (repoya dahil değil)

Bosch Sensortec Environmental Cluster (BSEC) kütüphanesi Bosch'un kendi lisansıyla
dağıtıldığı için bu repoda yer almıyor. Derlemeden önce:

1. BSEC 2.x'i indirin: https://www.bosch-sensortec.com/software-tools/software/bme688-software/
2. Başlık dosyalarını `include/` klasörüne kopyalayın:
   `bsec_interface.h`, `bsec_datatypes.h`, `bsec_interface_multi.h`
3. ESP32-C6 (RISC-V) için derlenmiş kütüphaneyi `lib/esp32/libalgobsec.a` olarak kopyalayın.
