---
versi: 3
terkunci: true
---

## Hook
Banyak aplikasi menaruh Redis di depan database-nya supaya respons terasa instan. Kenapa Redis bisa secepat itu? Ada tiga alasan.

## Data di memori
Pertama, Redis menyimpan data di RAM, bukan di disk. Membaca dari memori jauh lebih cepat daripada membaca dari SSD, apalagi hard disk.

## Satu thread, event loop
Kedua, Redis menjalankan perintah di satu thread dengan event loop. Tanpa rebutan lock, setiap perintah langsung dieksekusi berurutan.

## Struktur data sederhana
Ketiga, struktur datanya sederhana dan sudah dioptimalkan: string, hash, list, dan set. Sebagian besar operasinya selesai dalam waktu konstan.

## Kapan jangan pakai Redis
Tapi jangan jadikan Redis satu-satunya tempat data penting. RAM terbatas dan lebih mahal, dan kalau persistensi tidak diatur, data bisa hilang saat server mati.

## Penutup
Jadi: memori, satu thread, struktur sederhana. Simpan video ini, dan tulis di komentar topik system design berikutnya.
