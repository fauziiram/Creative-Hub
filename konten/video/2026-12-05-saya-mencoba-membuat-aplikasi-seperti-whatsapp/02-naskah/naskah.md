---
versi: 1
terkunci: true
---

## HOOK (0-5 detik)
Tantangan 24 jam: bikin aplikasi chat. Kesulitannya bukan tampilan, tapi bikin pesan sampai real-time, urut, dan nggak hilang.

## INTRO / CONTEXT (5-15 detik)
Saya kasih waktu satu hari, satu server, satu aplikasi chat mini. Ini bukan WhatsApp, tanpa klaim enkripsi atau skala besar. Timer 24 jam sudah jalan di pojok layar. Tampilannya sederhana, tapi pertanyaannya berat: gimana pesan sampai real-time, urut, dan nggak hilang?

## MAIN CONTENT: Scope dan WebSocket
Scope saya sempitkan: chat 1-on-1, status terkirim dan terbaca. Grup, media, dan panggilan saya buang dulu. Saya bangun WebSocket karena chat butuh koneksi dua arah yang selalu terbuka. Analoginya surat kilat: butuh jalur, nomor urut, dan bukti diterima. Dua ponsel saya taruh berdampingan, lalu ukur latency kirim sampai diterima.

## MAIN CONTENT: Pesan offline dan urutan
Masalah aslinya muncul saat penerima mati koneksi. Pesan nggak boleh hilang, jadi saya simpan dulu ke database. Tiap pesan dapat nomor urut dan id sementara, biar nggak dobel. Saat reconnect, pesan tertunda dikirim ulang dan diurutkan. Saya sempat putus koneksi paksa lalu sambung lagi.

## CLIMAX / KEY INSIGHT
Hasilnya: chat real-time jalan, status terkirim dan terbaca jalan, latency sudah saya ukur. Tapi grup, media, dan panggilan belum sempat. Insight-nya, yang sulit bukan mengirim pesan, tapi memastikan pesan sampai. Tampilan cuma permukaan; di baliknya ada jaminan pengiriman dan urutan.

## CLOSING / CTA
Dalam 24 jam, chat real-time-nya jadi, tapi versi ini masih jauh dari WhatsApp. Kalau punya satu hari lagi, fitur apa yang harus ada di versi 2? Tulis di komentar, dan ikuti seri System Design Santai.
