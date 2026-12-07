# Ide

Saya mencoba membuat aplikasi seperti WhatsApp hanya dalam 24 jam.
Hook: Saya mencoba membuat aplikasi seperti WhatsApp hanya dalam 24 jam. Ada satu fitur yang ternyata jauh lebih sulit dari kelihatannya.
Sudut: Tantangan waktu yang jujur: apa yang bisa jadi dalam sehari dan apa yang tidak.
Masalah: Orang mengira aplikasi chat itu sederhana karena tampilannya sederhana.
Pertanyaan: Apa yang membuat pesan bisa sampai real-time, urut, dan tidak hilang?
Alur:
- Umumkan tantangan 24 jam dan batasannya.
- Pilih fitur minimum yang dikejar.
- Bangun chat real-time dengan WebSocket.
- Hadapi masalah pesan offline dan urutan.
- Tunjukkan hasil akhir dan apa yang tidak sempat.
Penutup: Fitur apa yang harus ada di versi 2? Tulis di komentar.

- Format: 9:16
- Durasi: 90 detik
- Penonton: menengah
- Jenis hook: challenge

## Catatan

Penjelasan sederhana: Pesan itu seperti surat kilat: butuh jalur yang selalu terbuka, nomor urut, dan bukti sudah diterima.
Teknis: Pakai WebSocket untuk koneksi dua arah, database untuk menyimpan pesan, status terkirim dan terbaca, serta penanganan pesan saat penerima offline.
Eksperimen/bukti: Ukur latency pesan dari kirim sampai diterima, dan uji kasus koneksi putus lalu tersambung lagi. Catat jam kerja nyata dan fitur yang selesai.
Visual: Timer 24 jam di pojok layar, dua ponsel saling berkirim pesan, dan terminal log.
Perhatian: Ini aplikasi mini, bukan WhatsApp; jangan klaim enkripsi atau skala sebanding, dan sebut batasan jujur.
