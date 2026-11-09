import { agentToClientStream, parseClientStreamRequest } from '@anvia/client'
import { createClientStreamResponse } from '@anvia/server'
import { createFileRoute } from '@tanstack/react-router'
import { auth } from '#/lib/auth/auth'
import { errorMessage } from '#/agents/lib/errors'
import {
  ChatHttpError,
  readChatBody,
  readChatRequest,
} from '#/modules/chat/chat-request'
import {
  claimChatRun,
  releaseChatRun,
  saveChatInteraction,
} from '#/modules/chat/chat-state'

export const Route = createFileRoute('/api/chat')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get('origin')
        if (origin && origin !== new URL(request.url).origin)
          return new Response('Origin tidak diizinkan.', { status: 403 })
        try {
          const session = await auth.api.getSession({
            headers: request.headers,
          })
          if (!session) return new Response('Silakan login.', { status: 401 })
          const raw = await readChatBody(request)
          let input: ReturnType<typeof readChatRequest>
          try {
            input = readChatRequest(parseClientStreamRequest(raw))
          } catch {
            throw new ChatHttpError(
              400,
              'Pesan atau jawaban tidak valid. Pilih kucing dan kirim teks 1–4.000 karakter.',
            )
          }
          // Konfigurasi model dimuat setelah autentikasi dan validasi request.
          const { createRagAgent } = await import('#/agents/lib/agent')
          const run = await claimChatRun(session.user.id, input)
          async function* stream() {
            try {
              const agent = createRagAgent(run.userId, run.catId)
              for await (const event of agent.stream({
                ...run.runInput,
                abortSignal: request.signal,
              })) {
                if (event.type === 'interaction')
                  await saveChatInteraction(run, event.continuation)
                yield event
              }
            } finally {
              await releaseChatRun(run)
            }
          }
          return createClientStreamResponse({
            events: agentToClientStream({
              events: stream(),
              mapError: (error) => {
                console.error('Chat stream failed:', errorMessage(error))
                return {
                  message:
                    'Jawaban belum berhasil dimuat. Silakan coba lagi atau mulai chat baru.',
                }
              },
            }),
            format: 'jsonl',
            headers: { 'Cache-Control': 'no-store' },
          })
        } catch (error) {
          if (error instanceof ChatHttpError)
            return new Response(error.message, { status: error.status })
          console.error(
            'Chat request failed:',
            error instanceof Error ? error.name : 'UnknownError',
          )
          return new Response(
            'Layanan chat sedang tidak tersedia. Silakan coba lagi.',
            { status: 500 },
          )
        }
      },
    },
  },
})
