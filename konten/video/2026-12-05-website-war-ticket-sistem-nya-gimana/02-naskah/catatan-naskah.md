# Catatan naskah v1

## Klaim yang perlu dicek

- Angka kapasitas, benchmark, atau latensi konkret sengaja tidak dicantumkan; verifikasi bila ingin menambah data.
- Pastikan operasi atomik atau lock di Redis yang disebut sesuai versi dan konfigurasi yang dipakai.
- Strategi sharding per event atau region masih usulan, perlu divalidasi dengan pola akses nyata.
- Klaim bahwa load balancer dengan Kubernetes membuat scaling cepat perlu dicek terhadap batasan infrastruktur nyata.
- Klaim bahwa Kafka membuat database tidak jebol perlu divalidasi dengan kapasitas dan backpressure yang dipakai.

## Asumsi

- Penonton umum paham istilah dasar seperti server, database, dan request.
- Kecepatan bicara sekitar 2,5 kata per detik, jadi naskah sekitar 140 kata mendekati target 60 detik.
- Alur yang disetujui dianggap final dan tidak menambah topik baru.
- Istilah teknis dibiarkan dalam bahasa aslinya agar sesuai gaya seri.

## Sengaja dihindari

- Angka benchmark, kapasitas, dan latensi konkret.
- Kutipan atau klaim pengalaman produksi.
- Markdown, poin-poin, petunjuk adegan, dan emoji.
- Penjelasan konfigurasi rinci untuk Redis, Kafka, Kubernetes, atau PostgreSQL.
- Menyebut fitur atau versi produk yang tidak ada di alur.
