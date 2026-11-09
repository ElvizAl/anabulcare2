import 'dotenv/config'
import { OpenAIClient } from '@anvia/openai'

const apiKey = process.env.SUMOPOD_API_KEY?.trim()
const baseUrl = process.env.SUMOPOD_BASE_URL?.trim()
if (!apiKey || !baseUrl)
  throw new Error(
    'Isi SUMOPOD_API_KEY dan SUMOPOD_BASE_URL di file .env terlebih dahulu.',
  )

const client = new OpenAIClient({
  apiKey,
  baseUrl,
})

export const embeddingModel = client.embeddingModel({
  modelId: 'text-embedding-3-small',
  maxBatchSize: 10,
})
