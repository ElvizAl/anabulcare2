import { z } from 'zod'

export const RAG_SOURCE = 'src/agents/document/penyakit-pages.json'

export const ocrPagesSchema = z
  .array(
    z.object({
      page: z.number().int().positive(),
      text: z.string(),
    }),
  )
  .min(1)

export function buildDiseaseDocuments(input: unknown) {
  const pages = ocrPagesSchema.parse(input).sort((a, b) => a.page - b.page)
  if (new Set(pages.map((page) => page.page)).size !== pages.length) {
    throw new Error('Nomor halaman OCR duplikat.')
  }
  for (let index = 1; index < pages.length; index++) {
    if (pages[index].page !== pages[index - 1].page + 1) {
      throw new Error(
        'Halaman OCR tidak berurutan. Periksa sumber sebelum ingestion.',
      )
    }
  }

  let offset = 0
  const ranges = pages.map((page) => {
    const range = { ...page, start: offset, end: offset + page.text.length }
    offset = range.end + 2
    return range
  })
  const text = pages.map((page) => page.text).join('\n\n')
  const entries = [
    ...text.matchAll(/^(?:#{1,6}\s*)?(?:\*\*)?Entri\s+(\d+)\s*[—–-]\s*/gm),
  ]
  if (!entries.length)
    throw new Error('Tidak ditemukan judul Entri penyakit pada JSON OCR.')
  const ids = new Set<string>()

  return entries.map((entry, index) => {
    const start = entry.index
    const end = entries[index + 1]?.index ?? text.length
    const body = text.slice(start + entry[0].length, end)
    const definition = body.search(/\*\*Apa itu:\*\*/)
    if (definition < 0)
      throw new Error(`Entri ${entry[1]} tidak memiliki bagian Apa itu.`)
    // Judul OCR dapat berlanjut pada halaman berikutnya, termasuk heading baru.
    const diseaseName = body
      .slice(0, definition)
      .replace(/^[ \t]*#{1,6}[ \t]*/gm, '')
      .replace(/\*/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (!diseaseName) throw new Error(`Nama Entri ${entry[1]} kosong.`)
    const diseaseId = `penyakit-${String(Number(entry[1])).padStart(2, '0')}`
    if (ids.has(diseaseId))
      throw new Error(`ID penyakit duplikat: ${diseaseId}`)
    if (Number(entry[1]) !== index + 1)
      throw new Error(
        `Urutan entri tidak lengkap: mengharapkan ${index + 1}, menemukan ${entry[1]}.`,
      )
    ids.add(diseaseId)

    const segments = ranges
      .filter((page) => page.end > start && page.start < end)
      .map((page) => ({
        page: page.page,
        text: text
          .slice(Math.max(page.start, start), Math.min(page.end, end))
          .trim(),
      }))
      .filter((segment) => segment.text.length > 0)
    const first = segments[0]
    const last = segments[segments.length - 1]

    return {
      id: diseaseId,
      text:
        `Penyakit: ${diseaseName}\nID penyakit: ${diseaseId}\n\n` +
        segments
          .map((segment) => `[Halaman ${segment.page}]\n${segment.text}`)
          .join('\n\n'),
      metadata: {
        source: RAG_SOURCE,
        title: diseaseName,
        diseaseId,
        diseaseName,
        page: first.page,
        pageStart: first.page,
        pageEnd: last.page,
        sourcePages: segments.map((segment) => segment.page).join(','),
        version: 2,
      },
    }
  })
}
