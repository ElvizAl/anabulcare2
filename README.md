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

## Chat konsultasi

- `/chat` memakai tampilan ruang chat dari `.reference-last`: sidebar riwayat, pilihan kucing, pesan streaming, aktivitas tool, dan navigasi mobile.
- `/api/chat` membutuhkan session. Server memuat profil kucing milik pengguna dan riwayat dari Prisma memory; riwayat, identitas pengguna, dan continuation dari browser tidak dipercaya.
- Satu percakapan terikat ke satu kucing. Riwayat tetap dapat dibaca setelah profil dihapus; untuk melanjutkan gunakan chat baru dengan profil yang tersedia.
- `ask_followup` menampilkan form pertanyaan di chat. Pertanyaan tersimpan selama 24 jam dan dapat dilanjutkan setelah refresh. Continuation hanya disimpan di server, diperiksa kepemilikannya, dan diklaim secara atomik agar jawaban tidak diproses dua kali.
- Migrasi `20261109100000_chat` menambah tabel percakapan dan Anvia Prisma memory. Isi `OPENAI_API_KEY`, `OPENAI_BASE_URL`, dan `OPENAI_MODEL` untuk model chat. Pencarian membutuhkan konfigurasi embedding/Qdrant dan ingestion yang sudah selesai.
- Konfigurasi Lens opsional memakai `ANVIA_LENS_BASE_URL`, `ANVIA_LENS_PUBLIC_KEY`, dan `ANVIA_LENS_SECRET_KEY`.

## Tool konsultasi

Agent di `src/agents/lib/agent.ts` dibuat per pengguna dan kucing, serta mendaftarkan lima tool dari `src/agents/tool`:

- `get_cat_profile`: membaca profil kucing yang terikat ke percakapan, dengan pemeriksaan pemilik di server.

- `ask_followup`: pertanyaan lanjutan melalui interaksi Anvia yang menunggu jawaban pengguna.
- `assess_urgency`: checklist terbatas berdasarkan laporan pengguna; informasi yang belum diketahui tetap `unknown`, dan hasil negatif bukan kesimpulan bahwa kondisi aman.
- `cari_penyakit`: lima kandidat dari vector store, dibatasi ke sumber JSON proyek ini. Nama penyakit dan halaman sumber disertakan pada hasil.
- `grade_evidence`: memeriksa keberadaan kutipan pada nomor halaman di JSON OCR lokal. Hasilnya tidak membuktikan bahwa makna klaim benar atau relevan secara medis.

Pencarian menerima store dan embedding model sebagai dependency agar pengujian memakai data sintetis tanpa API eksternal. Pada runtime, agent memakai konfigurasi Qdrant dan Sumopod dari modul RAG yang sama dengan ingestion.

## Eval dokumen

Eval di `src/agents/evals` mengikuti `.reference-kucing`, memakai `faithfulness()` dan `runEvalCli()` bawaan Anvia dengan threshold **0,7**. Lima kasus edukasi mencakup FHV-1, FCV, ringworm, tungau telinga, dan obstruksi uretra. Setiap kasus memiliki `expected`, ID penyakit, halaman sumber, dan kutipan acuan yang divalidasi terhadap JSON OCR sebelum dijalankan.

```sh
bun run eval --list
bun run test:eval
bun run eval
bun run eval fhv-gejala-dan-latensi
```

Target memakai model, prompt dasar, dan tool pengetahuan yang sama dengan chat melalui `createKnowledgeAgent`. Mode ini menjawab pertanyaan edukasi dokumen: tidak memakai profil pasien, session, atau Prisma memory dan tidak membuat data di database. Alur konsultasi pasien, triase, dan jawaban interaksi perlu diuji terpisah di chat.

Judge menerima **jawaban akhir dan teks hasil `cari_penyakit` aktual**, tanpa memasukkan `expected`, kutipan acuan, seluruh JSON, pesan pengguna, atau hasil tool lain sebagai bukti. `expected` adalah acuan pembaca; faithfulness tidak mengukur kecocokan jawaban dengan `expected`, kelengkapan jawaban, maupun akurasi diagnosis. Jika agent tidak menyelesaikan jawaban atau retrieval kosong, kasus menjadi **invalid**, bukan pass.

Judge memakai `EVAL_MODEL`, `EVAL_BASE_URL`, dan `EVAL_API_KEY` jika terisi; masing-masing fallback ke `OPENAI_*`. Menggunakan model judge yang sama dengan model jawaban bisa menghasilkan bias. Eval memanggil layanan model dan embedding yang dikonfigurasi serta membaca Qdrant; tidak menjalankan ingestion.

Laporan JSON lengkap disimpan di `.evals/<run-id>.json` (diabaikan Git), berisi jawaban, konteks retrieval aktual, skor/alasan, rincian claim judge, usage, versi dataset SHA-256, dan status tiap kasus. Exit code: `0` semua lolos, `1` ada metric gagal, `2` ada invalid atau kegagalan konfigurasi/pelaporan. Kasus berjalan berurutan dengan timeout 180 detik per kasus, termasuk penilaian judge.

Jika ketiga konfigurasi Lens terisi, tracing dan eval reporter aktif seperti referensi (`includePayloads: true`, `includeMetadata: true`, `publishInvalid: true`). Jawaban, hasil retrieval, dan metadata eval dipublikasikan ke Lens yang dikonfigurasi. Tanpa konfigurasi Lens, eval tetap berjalan dan laporannya tersimpan lokal.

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
bun run test:tools
bun run test:chat
bun run test:eval
bun run build
```

Deploy hasil build dengan `node --env-file=.env .output/server/index.mjs`, atau injeksikan variabel environment melalui platform hosting. Jalankan `bun run db:migrate` pada database tujuan sebelum menjalankan aplikasi. Untuk regenerasi Prisma Client gunakan `bun run db:generate`.
