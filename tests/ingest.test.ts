import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  InMemoryVectorStore,
  ingestVectorDocuments,
} from '@anvia/core/vector-store'
import type { TextDocument } from '@anvia/core/documents'
import type { EmbeddingModel } from '@anvia/core/embeddings'
import {
  buildDiseaseDocuments,
  RAG_SOURCE,
} from '../src/agents/rag/diseases.ts'

async function dataset() {
  const json = await readFile(
    new URL('../src/agents/document/penyakit-pages.json', import.meta.url),
    'utf8',
  )
  const input: unknown = JSON.parse(json)
  return input
}

test('ingestion retains complete texts, source, scalar metadata, and page citations', async () => {
  const documents = buildDiseaseDocuments(await dataset())
  assert.equal(documents.length, 50)
  assert.equal(documents[0].id, 'penyakit-01')
  assert.equal(documents[0].metadata.source, RAG_SOURCE)
  assert.equal(documents[0].metadata.sourcePages, '1,2')
  assert.equal(documents[41].metadata.sourcePages, '44,45,46')
  assert.match(documents[41].text, /\[Halaman 45\]/)
  for (const document of documents) {
    assert.ok(document.metadata.diseaseName)
    assert.ok(
      Object.values(document.metadata).every((value) =>
        ['string', 'number', 'boolean'].includes(typeof value),
      ),
    )
  }
})

test('Anvia ingestion embeds one vector per disease and repeat upserts keep 50 documents', async () => {
  const documents = buildDiseaseDocuments(await dataset())
  const store = new InMemoryVectorStore<TextDocument>({ dimensions: 3 })
  const model: EmbeddingModel = {
    provider: 'fixture',
    modelId: 'fixture',
    dimensions: 3,
    maxBatchSize: 10,
    async embedTexts(texts) {
      return texts.map((document) => ({ document, vector: [1, 0, 0] }))
    },
  }
  for (let run = 0; run < 2; run++) {
    const result = await ingestVectorDocuments({
      store,
      documents,
      embeddingModel: model,
      chunking: { strategy: 'none' },
    })
    assert.equal(result.documents.length, 50)
    assert.ok(
      result.documents.every((document) => document.embeddings.length === 1),
    )
    assert.equal(store.len(), 50)
  }
  assert.equal(
    store.get({ id: documents[0].id })?.document.text,
    documents[0].text,
  )
})
