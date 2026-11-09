import type { DocumentCase } from './cases.ts'
import {
  buildDiseaseDocuments,
  ocrPagesSchema,
  RAG_SOURCE,
} from '../rag/diseases.ts'

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()

export function validateEvalCases(
  cases: readonly DocumentCase[],
  raw: unknown,
) {
  const documents = new Map(
    buildDiseaseDocuments(raw).map((document) => [document.id, document]),
  )
  const pages = new Map(
    ocrPagesSchema.parse(raw).map((page) => [page.page, normalize(page.text)]),
  )
  const ids = new Set<string>()
  for (const item of cases) {
    if (ids.has(item.id)) throw new Error(`ID kasus duplikat: ${item.id}`)
    ids.add(item.id)
    const document = documents.get(item.metadata.diseaseId)
    if (!document || item.metadata.source !== RAG_SOURCE)
      throw new Error(`Sumber kasus tidak valid: ${item.id}`)
    if (!item.metadata.evidence.length || !item.metadata.sourcePages.length)
      throw new Error(`Bukti kasus kosong: ${item.id}`)
    const sourcePages = document.metadata.sourcePages.split(',').map(Number)
    if (item.metadata.sourcePages.some((page) => !sourcePages.includes(page)))
      throw new Error(`Halaman bukan milik penyakit kasus: ${item.id}`)
    for (const reference of item.metadata.evidence) {
      const quote = normalize(reference.quote)
      if (
        quote.length < 20 ||
        !item.metadata.sourcePages.includes(reference.page) ||
        !pages.get(reference.page)?.includes(quote) ||
        !normalize(document.text).includes(quote)
      ) {
        throw new Error(
          `Kutipan acuan tidak cocok dengan dokumen: ${item.id}, halaman ${reference.page}`,
        )
      }
    }
  }
}
