import { QdrantVectorClient } from '@anvia/qdrant'
import { QdrantClient } from '@qdrant/js-client-rest'
import { vectorFilter } from '@anvia/core/vector-store'
import type { TextDocument } from '@anvia/core/documents'
import { RAG_SOURCE } from './diseases.ts'
import 'dotenv/config'

if (!process.env.QDRANT_URL?.trim())
  throw new Error('Isi QDRANT_URL di file .env terlebih dahulu.')

export const qdrantClient = new QdrantClient({
  url: process.env.QDRANT_URL,
  apiKey: process.env.QDRANT_API_KEY?.trim() || undefined,
})

const qdrant = new QdrantVectorClient({ client: qdrantClient })

export const store = qdrant.vectorStore<TextDocument>({
  collectionName:
    process.env.QDRANT_COLLECTION?.trim() || 'anabulcare-penyakit-diseases',
  dimensions: 1536,
  metric: 'cosine',
})

export const sourceFilter = vectorFilter.eq('source', RAG_SOURCE)
