# AnabulCare

Aplikasi TanStack Start dengan autentikasi email dan kata sandi menggunakan Better Auth, Prisma 7, dan PostgreSQL. UI beranda, login, dan registrasi diadaptasi dari https://github.com/ElvizAl/last pada commit `a6ce2dfe848e6fe372b6c6e2d4d54693ecb4d77e`.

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

Implementasi ini mencakup autentikasi dan UI beranda. CRUD kucing dan chatbot dari repo referensi belum dipindahkan.

## Pemeriksaan dan produksi

```sh
bun run typecheck
bun run lint
bun run test:auth
bun run build
```

Deploy hasil build dengan `node --env-file=.env .output/server/index.mjs`, atau injeksikan variabel environment melalui platform hosting. Jalankan `bun run db:migrate` pada database tujuan sebelum menjalankan aplikasi. Untuk regenerasi Prisma Client gunakan `bun run db:generate`.
