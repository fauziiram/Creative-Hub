# Logo produk

Taruh logo resmi di folder ini (SVG bila tersedia), diunduh dari brand kit atau
halaman pedoman merek pemiliknya. Jangan menggambar ulang atau mengubah warna
dan proporsinya.

Setelah menaruh berkas, isi entrinya di `core/src/logo/index.ts` (di root Creative Hub):

- `berkas`: path relatif ke `public/`, misalnya `logo/redis.svg`
- `sumber`: URL halaman brand kit tempat logo diambil
- `aturan`: ringkasan aturan pemakaian dari pemilik merek

Selama `berkas` kosong, video menampilkan slot bertuliskan nama produk.
Video yang akan dipublikasikan tidak boleh memakai logo tanpa `sumber`.
