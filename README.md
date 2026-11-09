# AnabulCare

Aplikasi TanStack Start dengan autentikasi dan profil kucing menggunakan Better Auth, Prisma 7, dan PostgreSQL. UI beranda, login, registrasi, dan Kucingku diadaptasi dari https://github.com/ElvizAl/last pada commit `a6ce2dfe848e6fe372b6c6e2d4d54693ecb4d77e`.

## Menjalankan aplikasi

1. Jalankan `bun install`.
2. Salin `.env.example` menjadi `.env` jika belum ada. Isi `DATABASE_URL` dengan koneksi PostgreSQL milikmu. Secret lokal sudah dibuat saat implementasi; pada instalasi baru, ganti `BETTER_AUTH_SECRET` dengan nilai acak minimal 32 karakter. Atur `BETTER_AUTH_URL` sesuai alamat aplikasi.
3. Untuk database kosong atau schema khusus aplikasi ini, jalankan `bun run db:migrate`. Migrasi membuat tabel `users`, `sessions`, `accounts`, `verifications`, dan enum `Role`. Jika database sudah memiliki tabel autentikasi atau riwayat migrasi, cocokkan skema dan lakukan baseline terlebih dahulu agar tidak berbenturan.
4. Jalankan `bun run dev`, lalu buka http://localhost:3000.

Jangan commit `.env`. Gunakan database/schema khusus AnabulCare agar terpisah dari aplikasi lain.

## Alur autentikasi

- `/register`: nama, email, kata sandi, dan konfirmasi. Kata sandi minimal 8 dan maksimal 128 karakter dengan huruf besar, huruf kecil, serta angka. Validasi juga berlaku pada endpoint pendaftaran Better Auth.
- Registrasi berhasil mengarah ke `/login`; registrasi gagal tetap di form.
- `/login`: server function memakai middleware database dan Better Auth untuk membuat session cookie. Berhasil masuk mengarah ke beranda; menu akun menampilkan nama, email, dan tombol keluar.
- Pengguna yang sudah masuk dialihkan dari halaman login/daftar ke beranda.
- `src/lib/auth/auth-session.ts` menyediakan `getSession` dan `ensureSession` untuk melindungi fitur berikutnya. Session berlaku 7 hari, diperbarui setiap hari, dengan cache cookie 5 menit.
- `/api/auth/$` menangani endpoint Better Auth, termasuk session dan logout. Role pengguna baru adalah `USER`; role tidak bisa diatur lewat form pendaftaran.

## Kucingku

- `/cats` hanya dapat diakses setelah login. Link tersedia di navigasi desktop/mobile dan menu akun.
- Tambah, pilih, edit, dan hapus profil kucing. Form dialog mencatat nama, jenis kelamin, tanggal lahir, ras, status vaksin, dan riwayat kesehatan.
- Tanggal lahir opsional, harus berupa tanggal yang benar, dan tidak boleh di masa depan (batas hari Asia/Makassar). Nilai disimpan sebagai tanggal UTC agar tidak bergeser saat ditampilkan.
- Semua server function memeriksa session. Pemilik diambil dari session; daftar, update, dan delete selalu dibatasi `userId` akun tersebut.
- Hapus membutuhkan konfirmasi di halaman. Migrasi `20261109070000_cats` menambah tabel `Cat`, enum, indeks pemilik, dan foreign key ke `users`.

Chatbot dari repo referensi belum dipindahkan.

## Ingestion pengetahuan penyakit

Ingestion langsung membaca `src/agents/document/penyakit-pages.json` dan memisahkan 56 halaman OCR menjadi 50 dokumen penyakit di memori, mengikuti alur `.reference-kucing`.

- `src/agents/rag/diseases.ts`: validasi halaman, pemisahan penyakit, dan metadata sumber.
- `src/agents/rag/embedding.ts`: model embedding Sumopod.
- `src/agents/rag/store.ts`: koneksi Qdrant dan filter sumber.
- `src/agents/rag/ingest.ts`: pipeline ingestion dan verifikasi data tersimpan.
- `src/agents/rag/search.ts`: pencarian untuk memeriksa hasil retrieval.

Isi `SUMOPOD_BASE_URL`, `SUMOPOD_API_KEY`, `QDRANT_URL`, dan `QDRANT_API_KEY` sesuai layanan yang digunakan. `QDRANT_COLLECTION` opsional, dengan default `anabulcare-penyakit-diseases`.

```sh
bun run rag:ingest --dry-run
bun run rag:ingest
bun run rag:search "kucing bersin dan mata berair"
```

Ingestion memakai Anvia dan `text-embedding-3-small` melalui Sumopod, 1536 dimensi dengan cosine similarity. Satu entri penyakit menjadi satu vector agar konteks lintas halaman tetap utuh. ID tetap membuat ingestion ulang mengganti entri yang sama. Koleksi yang sudah ada diperiksa kompatibilitas dimensi dan metric-nya.

ID dokumen berupa `penyakit-01` hingga `penyakit-50`. Metadata menyimpan `source`, `title`, `diseaseId`, `diseaseName`, `page`, `pageStart`, `pageEnd`, `sourcePages`, dan `version`. Daftar halaman disimpan sebagai string seperti `"1,2"` agar kompatibel dengan metadata Anvia. Teks diawali nama dan ID penyakit, lalu memuat penanda `[Halaman N]` pada setiap bagian sumber.

Sebelum upsert, ingestion memeriksa halaman berurutan, judul, dan 50 entri unik. Setelah upsert selesai, seluruh ID, teks, dan metadata dibaca ulang untuk diverifikasi. `--dry-run` hanya menampilkan daftar penyakit dan halaman, tanpa memuat koneksi embedding atau Qdrant. Pencarian memakai filter sumber yang sama dan mengembalikan lima kandidat; skor kemiripan merupakan hasil retrieval, bukan kepastian diagnosis.

## Pemeriksaan dan produksi

```sh
bun run typecheck
bun run lint
bun run test:auth
bun run test:cats
bun run test:rag
bun run build
```

Deploy hasil build dengan `node --env-file=.env .output/server/index.mjs`, atau injeksikan variabel environment melalui platform hosting. Jalankan `bun run db:migrate` pada database tujuan sebelum menjalankan aplikasi. Untuk regenerasi Prisma Client gunakan `bun run db:generate`.
