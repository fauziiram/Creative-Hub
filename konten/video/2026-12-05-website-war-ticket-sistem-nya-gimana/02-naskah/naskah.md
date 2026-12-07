---
versi: 1
terkunci: true
---

## Hook
Kenapa website tiket bisa tumbang pas war ticket?

## Sebar trafik pakai load balancer
Satu server nggak akan kuat. Taruh load balancer di depan, bagi request ke beberapa instance aplikasi. Jalankan di Kubernetes supaya scaling cepat dan tahan instance mati.

## Cek stok di Redis, kunci pengurangannya
Jangan tembak PostgreSQL tiap user cek sisa tiket. Simpan stok di Redis, pakai GET buat baca. Saat ngurangin stok, pakai operasi atomik atau lock, jangan pola GET lalu SET. Stok bisa minus kalau nggak dikunci.

## Antrikan pesanan pakai Kafka
Begitu user klik beli, jangan langsung tulis ke PostgreSQL. Lempar pesanan ke Kafka, lalu proses bertahap sesuai kapasitas. Yang kalah war dapat notifikasi habis. Database tetap aman, nggak jebol.

## PostgreSQL: replica buat baca, sharding buat tulis
Beban baca arahkan ke replica. Kalau data sudah besar, lakukan sharding tabel berdasarkan event atau region. Tujuannya jaga latency tetap rendah dan throughput tetap naik.

## Penutup
Intinya tiga lapis: sebar trafik, antrikan pesanan, tulis dengan aman. Sisanya soal latency dan throughput yang diukur, bukan ditebak.
