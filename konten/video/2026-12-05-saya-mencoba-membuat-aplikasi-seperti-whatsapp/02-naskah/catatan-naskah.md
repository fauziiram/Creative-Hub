# Catatan naskah v1

## Klaim yang perlu dicek

- Angka latency aktual dari pengukuran kirim sampai diterima.
- Database yang benar-benar dipakai dalam implementasi.
- Apakah uji koneksi putus lalu reconnect sudah dijalankan sebelum rekaman.
- Apakah status terkirim dan terbaca benar-benar berfungsi.
- Apakah nomor urut dan id sementara mencegah duplikat sesuai implementasi.
- Apakah batasan grup, media, panggilan, dan single server sudah sesuai kondisi akhir.
- Apakah durasi bicara final mendekati 90 detik.

## Asumsi

- Pengerjaan dilakukan sendiri dalam 24 jam efektif, dengan 1 server dan aplikasi mini.
- Scope versi 1 hanya chat 1-on-1, status terkirim dan terbaca, serta daftar percakapan.
- Fitur grup, media, dan panggilan memang tidak dikerjakan dalam 24 jam.
- Database yang disebut adalah database generik, bukan PostgreSQL, Redis, atau Kafka tertentu.
- Latency diukur dari kirim sampai diterima, tetapi angka hasil tidak dicantumkan dalam naskah.
- Mekanisme nomor urut dan id sementara mengikuti implementasi nyata, bukan teori.
- Naskah dibacakan untuk format vertikal 90 detik dengan tempo sekitar 2,5 kata per detik.

## Sengaja dihindari

- Sapaan pembuka klise dan petunjuk adegan.
- Markdown, emoji, dan format poin-poin.
- Klaim enkripsi, keamanan tingkat WhatsApp, atau skala sebanding.
- Angka benchmark atau latency fiktif.
- Menyebut PostgreSQL, Redis, Kafka, Kubernetes, load balancer, sharding, atau replica karena tidak ada bukti dipakai.
- Klaim bahwa semua fitur WhatsApp sudah direplikasi.
- Kalimat lebih dari 22 kata.
