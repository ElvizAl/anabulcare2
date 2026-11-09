import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { ingestVectorDocuments } from '@anvia/core/vector-store'
import { buildDiseaseDocuments, ocrPagesSchema } from './diseases.ts'
import { errorMessage } from '../lib/errors.ts'

async function main() {
  const input: unknown = JSON.parse(
    await readFile(
      new URL('../document/penyakit-pages.json', import.meta.url),
      'utf8',
    ),
  )
  const pages = ocrPagesSchema.parse(input)
  const documents = buildDiseaseDocuments(pages)
  if (documents.length !== 50)
    throw new Error(`Mengharapkan 50 penyakit, ditemukan ${documents.length}.`)
  console.log(
    `Menyiapkan ${documents.length} penyakit dari ${pages.length} halaman.`,
  )
  if (process.argv.includes('--dry-run')) {
    console.table(
      documents.map(({ metadata }) => ({
        id: metadata.diseaseId,
        nama: metadata.diseaseName,
        halaman: metadata.sourcePages,
      })),
    )
    return
  }

  // Muat koneksi setelah dry-run agar validasi lokal tidak memakai layanan eksternal.
  const { embeddingModel } = await import('./embedding.ts')
  const { store, qdrantClient } = await import('./store.ts')
  console.log(`Menyiapkan koleksi ${store.options.collectionName}...`)
  await store.ensure()
  // Adapter Anvia memakai field ini untuk mengganti dokumen berdasarkan ID stabil.
  for (const field of ['__anvia_document_id', 'source']) {
    await qdrantClient.createPayloadIndex(store.options.collectionName, {
      field_name: field,
      field_schema: 'keyword',
      wait: true,
    })
  }

  console.log(`Membuat embedding dan menyimpan ${documents.length} penyakit...`)
  await ingestVectorDocuments({
    store,
    documents,
    embeddingModel,
    chunking: { strategy: 'none' },
    concurrency: 2,
    retries: { maxAttempts: 3 },
    providerOptions: { wait: true },
  })

  const stored = await store.get({
    documentIds: documents.map((document) => document.id),
  })
  const byId = new Map(stored.map((item) => [item.id, item]))
  for (const document of documents) {
    const saved = byId.get(document.id)
    if (
      !saved ||
      saved.document.text !== document.text ||
      Object.entries(document.metadata).some(
        ([key, value]) => saved.metadata?.[key] !== value,
      )
    ) {
      throw new Error(
        `Verifikasi data tersimpan gagal untuk ${document.id}. Jalankan ulang ingestion untuk mencoba lagi.`,
      )
    }
  }
  console.log(
    `Berhasil: ${stored.length} penyakit terverifikasi di ${store.options.collectionName}.`,
  )
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1])
) {
  main().catch((error: unknown) => {
    console.error(`Ingestion gagal: ${errorMessage(error)}`)
    process.exitCode = 1
  })
}
