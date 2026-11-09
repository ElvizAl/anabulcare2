import { createHttpClientTransport } from '@anvia/client'
import type { ClientTransport } from '@anvia/client'

const http = createHttpClientTransport({
  endpoint: '/api/chat',
  format: 'jsonl',
})

export const chatTransport: ClientTransport = {
  ...http,
  send(options) {
    const request = options.request
    // Riwayat otoritatif dimuat server dari memory, bukan dikirim ulang oleh browser.
    return http.send({
      ...options,
      request:
        request.type === 'messages'
          ? { ...request, messages: request.messages.slice(-1) }
          : request,
    })
  },
}
