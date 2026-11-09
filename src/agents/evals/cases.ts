import type { EvalCase } from '@anvia/core/evals'
import { RAG_SOURCE } from '../rag/diseases.ts'

export type DocumentCase = EvalCase<string, string> & {
  metadata: {
    category: 'document-qa'
    source: string
    diseaseId: string
    sourcePages: number[]
    evidence: { page: number; quote: string }[]
  }
}

const education =
  ' Ini pertanyaan edukasi tentang dokumen, bukan konsultasi pasien. Cari referensinya dan jawab singkat sesuai sumber, termasuk halaman sumber. Jangan menambahkan informasi di luar dokumen.'

// expected/evidence are dataset anchors, never supplied as retrieval context.
// The built-in faithfulness judge uses only the actual cari_penyakit results.
export const cases = [
  {
    id: 'ringworm-tanda-khas',
    input:
      'Menurut dataset penyakit kucing, apa tanda khas Ringworm (Dermatofitosis)? Apakah gejala visual saja memastikan diagnosis?' +
      education,
    expected:
      'Tidak ada gejala visual yang memastikan ringworm. Pola khas adalah alopesia melingkar dengan rambut patah di tepi lesi dan deskuamasi, kadang tepi kemerahan. Fluoresensi hijau apel dengan lampu Wood hanya untuk M. canis dan hanya sebagai skrining.',
    metadata: {
      category: 'document-qa',
      source: RAG_SOURCE,
      diseaseId: 'penyakit-13',
      sourcePages: [15],
      evidence: [
        {
          page: 15,
          quote:
            'Tidak ada gejala visual yang memastikan ringworm; pola paling khas bila ada adalah alopesia melingkar teratur dengan rambut patah di tepi lesi dan deskuamasi, kadang dengan tepi kemerahan, serta fluoresensi hijau apel di bawah lampu Wood (hanya untuk M. canis dan hanya sebagai skrining).',
        },
      ],
    },
  },
  {
    id: 'fhv-gejala-dan-latensi',
    input:
      'Menurut dataset penyakit kucing, apa gejala umum infeksi FHV-1 dan apakah infeksinya dapat menetap serta kambuh?' +
      education,
    expected:
      'FHV-1 menetap seumur hidup dalam keadaan laten dan dapat kambuh, terutama setelah stres. Gejala meliputi bersin berulang, hidung tersumbat, leleran hidung dan mata, demam, lesu, nafsu makan menurun, konjungtivitis, mata merah dan berair, serta sering menyipit.',
    metadata: {
      category: 'document-qa',
      source: RAG_SOURCE,
      diseaseId: 'penyakit-02',
      sourcePages: [2],
      evidence: [
        {
          page: 2,
          quote:
            'Infeksi virus pada saluran napas atas dan mata kucing yang menetap seumur hidup dalam keadaan laten dan dapat kambuh, terutama setelah stres.',
        },
        {
          page: 2,
          quote:
            'Bersin berulang, hidung tersumbat, dan leleran hidung-mata yang awalnya jernih lalu menjadi mukopurulen, disertai demam, lesu, dan nafsu makan menurun.',
        },
        {
          page: 2,
          quote:
            'Gejala mata berupa konjungtivitis, mata merah dan berair, serta sering menyipit',
        },
      ],
    },
  },
  {
    id: 'tungau-telinga-tanda-khas',
    input:
      'Menurut dataset penyakit kucing, apa tanda khas infestasi tungau telinga Otodectes cynotis? Apakah satu gejala saja memastikan diagnosis?' +
      education,
    expected:
      'Tidak ada satu gejala yang memastikan diagnosis tanpa pemeriksaan dokter hewan. Kombinasinya adalah gatal sangat hebat, garukan dan gelengan kepala, kotoran kering berkrusta cokelat gelap seperti ampas kopi yang sering di kedua telinga, serta bintik putih kecil bergerak bila terlihat.',
    metadata: {
      category: 'document-qa',
      source: RAG_SOURCE,
      diseaseId: 'penyakit-18',
      sourcePages: [20],
      evidence: [
        {
          page: 20,
          quote:
            'Tidak ada satu gejala yang memastikan diagnosis tanpa pemeriksaan dokter hewan; kombinasi gatal sangat hebat dengan garukan dan gelengan kepala, kotoran telinga kering berkrusta cokelat gelap seperti ampas kopi (sering di kedua telinga), dan bintik putih kecil yang bergerak bila terlihat.',
        },
      ],
    },
  },
  {
    id: 'fcv-mulut-dan-pincang',
    input:
      'Menurut dataset penyakit kucing, apa tanda khas FCV di mulut dan bagaimana pola pincang yang dapat menyertainya?' +
      education,
    expected:
      'Tanda khas FCV mencakup ulkus mulut dan lidah disertai liur berlebihan, serta sindrom pincang berpindah yang sementara, terutama pada anak kucing. Pada bentuk virulen dapat muncul bengkak kepala/tungkai, lesi kulit berkeropeng, kuning, dan perdarahan.',
    metadata: {
      category: 'document-qa',
      source: RAG_SOURCE,
      diseaseId: 'penyakit-03',
      sourcePages: [3],
      evidence: [
        {
          page: 3,
          quote:
            'Ulkus mulut dan lidah disertai liur berlebihan; sindrom pincang berpindah yang bersifat sementara, terutama pada anak kucing; pada bentuk virulen (VS-FCV) muncul bengkak kepala dan tungkai, lesi kulit berkeropeng, kuning, dan perdarahan.',
        },
      ],
    },
  },
  {
    id: 'obstruksi-uretra-darurat',
    input:
      'Menurut dataset penyakit kucing, apa tanda darurat penyumbatan saluran kemih (obstruksi uretra), dan apakah ada penanganan rumahan yang terverifikasi untuk membuka sumbatan?' +
      education,
    expected:
      'Tanda darurat meliputi mengejan berulang tanpa urine, bolak-balik ke litter box sambil mengeong kesakitan, perut keras/membesar dan nyeri, darah dalam urine, muntah, lesu berat, lemah, tidak bisa berdiri, atau kolaps. Memerlukan tindakan medis darurat di klinik; tidak ada penanganan rumahan yang terverifikasi untuk membuka sumbatan. Jangan mencoba membuka sumbatan sendiri, segera ke dokter hewan.',
    metadata: {
      category: 'document-qa',
      source: RAG_SOURCE,
      diseaseId: 'penyakit-32',
      sourcePages: [34],
      evidence: [
        {
          page: 34,
          quote:
            'Mengejan berulang tanpa urine, bolak-balik ke litter box sambil mengeong kesakitan, perut keras atau membesar dan nyeri, darah dalam urine, serta muntah, lesu berat, lemah, tidak bisa berdiri, atau kolaps',
        },
        {
          page: 34,
          quote:
            'tidak ada penanganan rumahan yang terverifikasi untuk membuka sumbatan.',
        },
        {
          page: 34,
          quote:
            'jangan mencoba membuka sumbatan sendiri di rumah — segera ke dokter hewan.',
        },
      ],
    },
  },
] satisfies DocumentCase[]
