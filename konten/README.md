# Konten

Semua bahan setiap seri dan video ada di folder ini. **Folder adalah sumber kebenaran.**
Database Creative Hub hanya indeks dan antrean job, dan bisa dibangun ulang dari folder ini.
Artinya kamu, AI di Creative Hub, atau agen coding (misalnya OpenCode) bisa membaca dan
mengubah isi video langsung lewat file.

```
konten/
├─ seri/<id-seri>/
│  ├─ seri.json           bible: tema, maskot, format, glosarium
│  └─ aset/               aset bersama seri (logo, ikon tambahan, musik) + aset.json
└─ video/<tanggal>-<slug>/
   ├─ video.json          ide, seri, format, durasi, tahap, status gerbang
   ├─ README.md           ringkasan video, dibuat ulang otomatis setiap ada perubahan
   ├─ 01-ide.md           ide dan catatan awal
   ├─ 02-naskah/          alur.json, naskah.md (boleh diedit tangan), riwayat/
   ├─ 03-storyboard/      storyboard.json, data aset per scene
   ├─ aset/               aset.json + ai/ + unduhan/ + manual/
   ├─ 04-suara/           rekaman, transkrip.json, laporan.md
   ├─ 05-render/          hasil MP4, thumbnail, SRT, metadata, laporan pemeriksa
   └─ catatan/            riset, link referensi, apa pun yang membantu
```

## Tiga cara aset masuk

| Asal | Folder | Siapa | Wajib dicatat di `aset.json` |
| --- | --- | --- | --- |
| AI membuat | `aset/ai/` | Skill Aset | prompt atau skill yang membuat, `status_cek` |
| Diambil dari web | `aset/unduhan/` | AI lewat browser, atau kamu | URL sumber, lisensi, tanggal diambil |
| Ditambah manual | `aset/manual/` | Kamu | lisensi (atau "milik sendiri") |

File baru yang ditaruh di salah satu folder itu otomatis didaftarkan ke `aset.json`
dengan status "perlu dilengkapi" sampai sumber dan lisensinya diisi.

## Aturan

- Aset tanpa lisensi yang jelas boleh dipakai untuk pratinjau, tapi **render untuk dipublikasikan ditolak**.
- Dari web hanya diambil dari sumber yang jelas lisensinya: brand kit resmi (untuk logo), Wikimedia Commons, set ikon open source, dokumentasi resmi dengan lisensi terbuka. Bukan dari hasil pencarian gambar acak.
- Logo dipakai apa adanya, tidak digambar ulang atau diubah.
- `README.md` di folder video dibuat otomatis; catatan bebas taruh di `catatan/` atau `01-ide.md`.
- Media besar (`*.wav`, `*.mp4`, `*.mov`) tidak masuk git; folder lain boleh.
