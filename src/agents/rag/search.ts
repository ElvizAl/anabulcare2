import { retrieveDocuments } from '@anvia/core/vector-store'
import { errorMessage } from '../lib/errors.ts'

try {
  const query = process.argv.slice(2).join(' ').trim()
  if (!query) throw new Error('Gunakan: bun run rag:search "gejala kucing"')
  const { embeddingModel } = await import('./embedding.ts')
  const { store, sourceFilter } = await import('./store.ts')
  await store.validate()
  const results = await retrieveDocuments({
    store,
    model: embeddingModel,
    query,
    topK: 5,
    filter: sourceFilter,
  })
  console.log(
    JSON.stringify(
      results.map((result) => ({
        id: result.id,
        score: result.score,
        metadata: result.metadata,
        text: result.document.text,
      })),
      null,
      2,
    ),
  )
} catch (error) {
  console.error(`Pencarian gagal: ${errorMessage(error)}`)
  process.exitCode = 1
}
