import { OpenAIClient } from '@anvia/openai'
import 'dotenv/config'

const client = new OpenAIClient({
  apiKey: process.env.OPENAI_API_KEY!,
  baseUrl: process.env.OPENAI_BASE_URL!,
})

export const chatModel = client.completionModel({
  modelId: process.env.OPENAI_MODEL!,
  api: 'chat',
})

const judgeClient = new OpenAIClient({
  apiKey: process.env.EVAL_API_KEY?.trim() || process.env.OPENAI_API_KEY!,
  baseUrl: process.env.EVAL_BASE_URL?.trim() || process.env.OPENAI_BASE_URL!,
})

export const judgeModel = judgeClient.completionModel({
  modelId: process.env.EVAL_MODEL?.trim() || process.env.OPENAI_MODEL!,
  api: 'chat',
})
