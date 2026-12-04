---
versi: 4
terkunci: true
---

## Hook
Kenapa Redis bisa secepat itu? Banyak aplikasi menaruh Redis di depan database supaya respons terasa instan.

## Data di memori
Alasan pertama: Redis menyimpan data di RAM, bukan di disk. Membaca dari RAM jauh lebih cepat daripada dari SSD, apalagi hard disk. Coba di terminal: perintah SET menyimpan nilai, dan GET mengambilnya lagi.

## Satu thread, event loop
Alasan kedua: Redis menjalankan perintah di satu thread dengan event loop. Semua permintaan masuk antrean, lalu dikerjakan satu per satu tanpa rebutan lock. Dari aplikasi, kodenya juga singkat. Buat klien, sambungkan, lalu simpan dan ambil nilai.

## Struktur data sederhana
Alasan ketiga: struktur datanya sederhana. Ada string, hash, list, dan set.

## Kapan jangan pakai Redis
Tapi jangan jadikan Redis satu-satunya tempat data penting. RAM terbatas, dan tanpa persistensi data bisa hilang saat server mati.

## Penutup
Jadi ingat: memori, satu thread, struktur sederhana.
