import { readFile } from 'node:fs/promises'
import { createTool } from '@anvia/core'
import { z } from 'zod'
import { ocrPagesSchema } from '../rag/diseases.ts'

const inputSchema = z.object({
  evidence: z
    .array(
      z.object({
        claim: z
          .string()
          .trim()
          .min(1)
          .describe('Pernyataan yang akan disampaikan dalam jawaban.'),
        references: z
          .array(
            z.object({
              page: z.number().int().positive(),
              quote: z
                .string()
                .trim()
                .min(20)
                .describe(
                  'Kutipan persis dari hasil cari_penyakit yang mendukung pernyataan.',
                ),
            }),
          )
          .max(5),
      }),
    )
    .min(1)
    .max(10),
})
const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()

export async function gradeEvidence(input: z.input<typeof inputSchema>) {
  const { evidence } = inputSchema.parse(input)
  let pages: z.infer<typeof ocrPagesSchema>
  try {
    pages = ocrPagesSchema.parse(
      JSON.parse(
        await readFile(
          new URL('../document/penyakit-pages.json', import.meta.url),
          'utf8',
        ),
      ),
    )
    if (new Set(pages.map((page) => page.page)).size !== pages.length)
      throw new Error('Nomor halaman OCR duplikat.')
  } catch {
    return {
      grade: 'unavailable',
      message:
        'JSON OCR tidak tersedia atau tidak valid; bukti tidak dapat diverifikasi.',
    }
  }

  const claims = evidence.map(({ claim, references }) => {
    const checked = references.map(({ page, quote }) => {
      const source = pages.find((entry) => entry.page === page)
      return {
        page,
        quoteFound:
          !!source && normalize(source.text).includes(normalize(quote)),
      }
    })
    return {
      claim,
      references: checked,
      hasVerifiedQuote: checked.some((entry) => entry.quoteFound),
    }
  })
  const allVerified = claims.every(
    (entry) =>
      entry.hasVerifiedQuote &&
      entry.references.every((reference) => reference.quoteFound),
  )
  const anyVerified = claims.some((entry) => entry.hasVerifiedQuote)

  return {
    grade: allVerified
      ? 'quotes_verified'
      : anyVerified
        ? 'partial'
        : 'insufficient',
    claims,
    nextAction: allVerified
      ? 'Periksa apakah kutipan benar-benar mendukung makna setiap klaim sebelum menjawab.'
      : 'Cari bukti tambahan atau hilangkan klaim yang belum didukung; sampaikan keterbatasan jika pencarian tetap tidak cukup.',
    limitation:
      'Pemeriksaan ini hanya memverifikasi keberadaan kutipan pada halaman OCR. Tidak menilai kebenaran medis, relevansi semantik, kecukupan diagnosis, atau memastikan hasil di Qdrant sama dengan JSON lokal.',
  }
}

export const gradeEvidenceTool = createTool({
  name: 'grade_evidence',
  description:
    'Periksa keberadaan kutipan RAG dan nomor halamannya pada JSON OCR sebelum menyusun hasil konsultasi. Masukkan klaim dan kutipan sumbernya. quotes_verified bukan bukti bahwa makna klaim benar; tetap periksa relevansi dan pertentangan antar sumber.',
  inputSchema,
  execute: gradeEvidence,
})
