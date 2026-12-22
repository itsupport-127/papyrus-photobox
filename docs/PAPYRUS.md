# Papyrus Photobox — catatan pergantian nama

Proyek ini salinan dari POPSNAP Photobox yang diganti nama menjadi **Papyrus**.

## Yang sudah diganti
- Teks di layar, judul jendela, nama aplikasi (`productName`, `appId` = `com.papyrus.photobox`), tray, dialog.
- Variabel lingkungan: `PAPYRUS_DATA`, `PAPYRUS_LIBRARY`, `PAPYRUS_ALLOW_LAN`, `PAPYRUS_URL`, `PAPYRUS_API`, dst.
- Folder: data aplikasi `%AppData%\PAPYRUS`, foto `Documents\PAPYRUS-Photos`, pustaka `Pictures\PAPYRUS`.
- Nama file: `papyrus.db`, `papyrus-settings.json`, `start-papyrus.bat`, `stop-papyrus.bat`, `papyrus_canon_bridge.exe`, `papyrus_nikon_bridge.exe`.
- Kunci penyimpanan browser (`papyrus_auth_token`, dst): semua pengguna admin perlu login ulang sekali.
- Layar Welcome memakai desain baru (kain kotak-kotak, renda, judul Papyrus, tombol START). Aset: `frontend/src/assets/welcome/` dan `frontend/src/assets/logo-papyrus.png`.

## Sengaja TIDAK diganti (supaya tetap cocok dengan sistem lain)
- `popsnap-share.json` di folder arsip sesi: dibaca halaman "Unggah manual" di website galeri.
- `backend/remoteSpec.js`: salinan persis dari server popsnap-remote.
- Nama layanan lain: `popsnap-kasir`, `popsnap-gallery`, `popsnap-remote`, `popsnap-paygate`, `popsnap-dashboard`.
- `native/canon/papyrus_canon_bridge.cpp`: isi tidak diubah (program kamera yang sudah dikompilasi masih memakai nama lamanya di dalam; fungsinya sama).

## Pindah dari POPSNAP ke Papyrus di PC yang sama
Data lama ada di `%AppData%\POPSNAP`, `Documents\POPSNAP-Photos`, dan `Pictures\POPSNAP`. Aplikasi Papyrus mencari folder bernama baru, jadi data lama TIDAK terbaca otomatis. Salin atau ganti nama ketiga folder itu (database di dalamnya juga bernama `popsnap.db` -> `papyrus.db`) sebelum menjalankan Papyrus pertama kali.
