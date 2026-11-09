import type { ClientStreamRequest } from '@anvia/client'
import { z } from 'zod'

export class ChatHttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function readChatBody(request: Request) {
  const limit = 64_000
  if (Number(request.headers.get('content-length')) > limit)
    throw new ChatHttpError(413, 'Pesan terlalu panjang.')
  const reader = request.body?.getReader()
  if (!reader) throw new ChatHttpError(400, 'Pesan tidak valid.')
  let raw = ''
  let size = 0
  const decoder = new TextDecoder()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        throw new ChatHttpError(413, 'Pesan terlalu panjang.')
      }
      raw += decoder.decode(value, { stream: true })
    }
    raw += decoder.decode()
  } finally {
    reader.releaseLock()
  }
  try {
    const input: unknown = JSON.parse(raw)
    return input
  } catch {
    throw new ChatHttpError(400, 'Pesan tidak valid.')
  }
}

export function readChatRequest(body: ClientStreamRequest) {
  if (body.resume)
    throw new ChatHttpError(400, 'Pemuatan ulang stream belum didukung.')
  if (body.type === 'messages')
    return { kind: 'message' as const, ...readChatInput(body) }
  if (
    body.response.type !== 'tool-question' ||
    body.response.answers.length > 4 ||
    body.response.answers.some((answer) => answer.value.length > 4000) ||
    body.interactionId.length > 200
  ) {
    throw new ChatHttpError(400, 'Jawaban pertanyaan tidak valid.')
  }
  return {
    kind: 'response' as const,
    interactionId: body.interactionId,
    response: body.response,
  }
}

const metadataSchema = z.object({
  sessionId: z.uuid(),
  catId: z.string().trim().min(1).max(100),
})

export function readChatInput(body: ClientStreamRequest) {
  if (body.type !== 'messages')
    throw new Error('Respons interaksi belum didukung.')

  const lastMessage = body.messages.at(-1)
  if (lastMessage?.role !== 'user') {
    throw new Error('Kirim pesan teks terlebih dahulu.')
  }

  const metadata = metadataSchema.safeParse(lastMessage.metadata)
  if (!metadata.success) throw new Error('ID percakapan tidak valid.')

  const content = lastMessage.content
  if (
    Array.isArray(content) &&
    !content.every((part) => part.type === 'text')
  ) {
    throw new Error('Kirim pesan teks terlebih dahulu.')
  }
  const prompt =
    typeof content === 'string'
      ? content.trim()
      : content
          .map((part) => part.text)
          .join('\n')
          .trim()
  if (!prompt || prompt.length > 4000) {
    throw new Error('Pesan harus berisi 1–4.000 karakter.')
  }

  return {
    sessionId: metadata.data.sessionId,
    catId: metadata.data.catId,
    prompt,
  }
}
