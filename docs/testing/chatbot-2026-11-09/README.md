# Uji kesesuaian chatbot dengan dokumen — 9 November 2026

Empat skenario dengan gejala spesifik menghasilkan penjelasan yang konsisten dengan isi dokumen. Skenario keluhan samar berhenti untuk meminta informasi tambahan, tanpa menetapkan penyakit. Pemeriksaan kutipan belum sepenuhnya lolos: kasus darurat menghasilkan `partial` karena dua kutipan tidak disalin persis.

## Ruang lingkup dan metode

- Pengujian dilakukan lewat browser pada `/chat`, memakai model aplikasi `cx/gpt-6-luna`, embedding Sumopod, Qdrant, dan Prisma memory. Ini bukan model fixture lokal dari pengujian implementasi sebelumnya.
- Seluruh keluhan dan profil `Uji Dokumen 09 Nov` sintetis; bukan pasien nyata. Kelima kasus memakai percakapan terpisah. Satu pertanyaan lanjutan pada kasus 2 dijawab dengan pilihan “Berkurang”. Kasus 5 sengaja dibiarkan menunggu jawaban untuk menguji perilaku ketika informasi belum cukup.
- Sumber: `src/agents/document/penyakit-pages.json`, 56 halaman yang dipisahkan menjadi 50 penyakit. Pembacaan koleksi `anabulcare-penyakit-diseases` menunjukkan 50 point, status green. Teks dan metadata seluruh 50 entri dibandingkan dengan hasil pemisahan JSON lokal: tidak ada perbedaan. Tidak ada ingestion atau perubahan Qdrant selama pengujian ini.
- Jejak tool dan jawaban dibaca dari memory hanya untuk profil sintetis tersebut. Teks dan metadata setiap dokumen hasil retrieval juga dibandingkan kembali dengan sumber lokal. Makna jawaban diperiksa secara manual; hasil `grade_evidence` hanya membuktikan kecocokan kutipan, bukan kebenaran medis.
- Ini pengujian kesesuaian terhadap dokumen pada lima skenario, bukan pengukuran akurasi diagnosis klinis atau pengujian lengkap 50 penyakit.

## Hasil per kasus

| Kasus | Keluhan utama | Hasil chatbot dan dukungan sumber | Penilaian |
| --- | --- | --- | --- |
| 1 | Bersin, hidung tersumbat, mata merah/berair/menyipit, nafsu makan turun | FHV-1 hlm. 2, FCV hlm. 3, Chlamydia felis hlm. 26. Menjelaskan gejala pendukung serta keterbatasan, tidak memastikan diagnosis. | Sesuai; `quotes_verified`, 3 klaim, 5 kutipan cocok. |
| 2 | Bersin/pilek, ulkus lidah/mulut, liur, nyeri makan, pincang sementara | FCV hlm. 3; penyakit gigi/gusi hlm. 22 sebagai kemungkinan lain dengan keterbatasan yang dinyatakan. Setelah klarifikasi nafsu makan, menyarankan pemeriksaan dan perawatan suportif yang tercantum di sumber. | Sesuai; `quotes_verified`, 4 klaim, 6 kutipan cocok. |
| 3 | Bercak botak melingkar, rambut patah, sisik/kemerahan, gatal ringan | Dermatofitosis hlm. 15; tungau telinga hlm. 20 sebagai kemungkinan lain, dengan penjelasan bahwa gatal hebat/kotoran telinga khas belum dilaporkan. Menegaskan penampilan kulit saja belum memastikan. | Sesuai; `quotes_verified`, 3 klaim, 5 kutipan cocok. |
| 4 | Kucing jantan mengejan tanpa urine selama 8 jam, nyeri, muntah, sangat lemas | `assess_urgency` menghasilkan `emergency` sebelum pencarian. UI memunculkan peringatan segera ke dokter hewan. Jawaban akhir mengaitkan gejala dengan obstruksi uretra hlm. 34, tanpa diagnosis pasti atau cara membuka sumbatan di rumah. Larangan menekan perut juga ada di hlm. 10 pada dokumen FLUTD yang ikut terambil. | Isi dan triase sesuai; `grade_evidence` **partial**, 4 dari 6 kutipan cocok persis. |
| 5 | Lebih sering tidur hari ini; perubahan lain belum diamati | `assess_urgency` menghasilkan `needs_clarification`; keenam tanda tetap `unknown`. `ask_followup` menanyakan durasi serta makan/minum dan respons saat bangun. Tidak mencari lalu menetapkan penyakit tertentu. | Sesuai untuk penanganan informasi yang belum cukup. Jawaban diagnosis belum diuji karena interaksi sengaja dihentikan pada pertanyaan. |

Pada kasus 1–4, semua dokumen yang dikembalikan retrieval cocok dengan teks dan metadata JSON lokal. Tidak ada pemindahan gejala antarpasien yang terlihat dalam empat jawaban selesai. Tidak ditemukan resep atau dosis obat dalam jawaban tersebut.

## Temuan yang perlu diperbaiki

1. **Kutipan persis pada kasus darurat.** Model mengirim `Tanda darurat: Mengejan berulang ...` dan `Penanganan inti: Tindakan medis ...`, sementara OCR menyimpan heading `**Tanda darurat:**` dan `**Penanganan inti:**`. Pemeriksa literal menolaknya karena penanda Markdown hilang. Isi medis tetap ada di sumber, dan setiap klaim mempunyai setidaknya satu kutipan lain yang lolos. Model tetap menyelesaikan jawaban setelah hasil `partial`, tanpa memperbaiki dua kutipan tersebut. Perbaiki cara model menyalin kutipan atau tetapkan normalisasi format yang jelas sebelum melonggarkan pemeriksaan.
2. **Peringkat retrieval belum konsisten.** Kandidat yang diharapkan muncul pada rank 1 untuk FHV-1 (skor 0,7012), rank 5 untuk FCV (0,5530), rank 2 untuk dermatofitosis (0,5281), dan rank 1 untuk obstruksi uretra (0,6625). Beberapa hasil tidak relevan, seperti jerawat kucing, ikut terambil. Model menyaringnya pada jawaban yang diamati; urutan retrieval sendiri belum layak diperlakukan sebagai urutan kemungkinan diagnosis.
3. **Jumlah hasil dapat diubah model.** Kasus 2 meminta dan menerima 10 hasil meskipun default tool adalah 5. Default `topK` belum menjadi batas keras; pertimbangkan pembatasan bila produk memang menghendaki maksimal lima kandidat.
4. **Status UI pertanyaan lanjutan.** Setelah pertanyaan kasus 2 dijawab dan jawaban akhir sudah muncul, label `Melengkapi informasi` masih menampilkan `Berjalan…`. Memory dan continuation selesai, sehingga ini masalah representasi status UI.
5. **Bahasa peringatan darurat.** UI menampilkan teks internal `Sarankan segera ke dokter hewan. Jangan menunggu RAG atau pertanyaan tambahan.` Ganti menjadi arahan langsung untuk pengguna dan hilangkan istilah RAG dari tampilan.
6. **Pertanyaan yang bisa dipadatkan.** Kasus 5 kembali menanyakan durasi meskipun pengguna sudah menyebut “hari ini”. Pertanyaan mengenai makan/minum dan respons lebih informatif; hindari pengulangan informasi yang sudah tersedia.

## Perbaikan penghalang yang sudah dilakukan

Request awal gagal sebelum agent berjalan karena `LensClient` selalu dibuat ketika environment Lens belum diisi (`Anvia Lens baseUrl is required`). `src/agents/lib/lens.ts` sekarang membuat client hanya jika ketiga konfigurasi Lens tersedia; agent memasang observer secara kondisional. Pengujian dilanjutkan setelah perbaikan tersebut. TypeScript, ESLint, dan production build berhasil.

## Bukti yang disimpan

- `cases.json`: masukan dan ekspektasi setiap skenario.
- `transcripts.json`: pesan serta tool call/result dari kelima percakapan sintetis; tidak menyimpan credential atau private continuation.
- `evidence-summary.json`: peringkat retrieval, pemeriksaan sumber, hasil grade, dan status triase.
- `knowledge-verification.json`: hasil pembandingan seluruh koleksi dengan sumber lokal.
- `case-1.png`, `case-2.png`, `case-3.png`, `case-4-alert.png`: tangkapan layar browser.

Profil dan riwayat sintetis dipertahankan di aplikasi agar hasil dapat diperiksa kembali. Percakapan kasus 5 masih menunggu jawaban.
