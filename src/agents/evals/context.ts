import { z } from 'zod'

const messagesSchema = z.array(
  z.object({ role: z.string(), content: z.unknown() }),
)
const resultSchema = z.object({
  type: z.literal('tool-result'),
  toolName: z.literal('cari_penyakit'),
  output: z.union([
    z.object({ type: z.literal('json'), value: z.unknown() }),
    z.object({ type: z.literal('text'), value: z.string() }),
  ]),
})
const documentsSchema = z.array(
  z.object({
    document: z.union([z.string(), z.object({ text: z.string() })]),
  }),
)

export function extractRetrievalContext(messages: unknown): string[] {
  const texts = new Set<string>()
  for (const message of messagesSchema.parse(messages)) {
    if (message.role !== 'tool' || !Array.isArray(message.content)) continue
    for (const part of message.content) {
      const result = resultSchema.safeParse(part)
      if (!result.success) continue
      let value = result.data.output.value
      if (result.data.output.type === 'text') {
        try {
          value = JSON.parse(result.data.output.value)
        } catch {
          continue
        }
      }
      const documents = documentsSchema.safeParse(value)
      if (!documents.success) continue
      for (const { document } of documents.data) {
        const text = typeof document === 'string' ? document : document.text
        if (text.trim()) texts.add(text)
      }
    }
  }
  return [...texts]
}
