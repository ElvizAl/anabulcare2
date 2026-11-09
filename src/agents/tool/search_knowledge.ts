import { createVectorSearchTool, vectorFilter } from '@anvia/core/vector-store'
import type { VectorStore } from '@anvia/core/vector-store'
import type { EmbeddingModel } from '@anvia/core/embeddings'
import type { TextDocument } from '@anvia/core/documents'
import { RAG_SOURCE } from '../rag/diseases.ts'

export function createSearchPenyakit({
  store,
  model,
}: {
  store: VectorStore<TextDocument>
  model: EmbeddingModel
}) {
  return createVectorSearchTool({
    name: 'cari_penyakit',
    description:
      'Cari berdasarkan gejala pengguna; nama penyakit tidak harus diketahui. Hasil berisi teks penyakit dan metadata diseaseId, diseaseName, serta halaman asal. Gunakan nama penyakit persis dari hasil. Penanda [Halaman N] menunjukkan lokasi kutipan untuk grade_evidence. Skor kemiripan bukan kepastian diagnosis.',
    store,
    model,
    topK: 5,
    filter: vectorFilter.eq('source', RAG_SOURCE),
  })
}
