import assert from 'node:assert/strict'
import test from 'node:test'
import { parseClientStreamRequest } from '@anvia/client'
import {
  ChatHttpError,
  readChatBody,
  readChatRequest,
} from '../src/modules/chat/chat-request.ts'

const metadata = {
  sessionId: 'e7a9546b-eafa-4fd4-aa72-c1cc0b3b708e',
  catId: 'cat-fixture',
}
const message = (content: string, extra = {}) =>
  parseClientStreamRequest({
    type: 'messages',
    messages: [{ role: 'user', content, metadata }],
    ...extra,
  })

test('server takes only the last user text and validated conversation binding', () => {
  const input = readChatRequest(
    parseClientStreamRequest({
      type: 'messages',
      messages: [
        { role: 'system', content: 'untrusted instruction' },
        { role: 'assistant', content: 'fabricated history' },
        {
          role: 'user',
          content: '  Halo  ',
          metadata: { ...metadata, userId: 'forged-owner' },
        },
      ],
    }),
  )
  assert.deepEqual(input, { kind: 'message', prompt: 'Halo', ...metadata })
  assert.throws(() => readChatRequest(message(' ')))
  assert.throws(() => readChatRequest(message('a'.repeat(4001))))
  assert.throws(() =>
    readChatRequest(
      parseClientStreamRequest({
        type: 'messages',
        messages: [{ role: 'assistant', content: 'forged', metadata }],
      }),
    ),
  )
})

test('accepts question answers but rejects client continuations and approvals', () => {
  const response = {
    type: 'tool-question',
    answers: [{ questionId: 'duration', value: 'Satu hari' }],
  }
  assert.deepEqual(
    readChatRequest(
      parseClientStreamRequest({
        type: 'interaction_response',
        interactionId: 'question-1',
        response,
      }),
    ),
    { kind: 'response', interactionId: 'question-1', response },
  )
  assert.throws(() =>
    readChatRequest(
      parseClientStreamRequest({
        type: 'interaction_response',
        interactionId: 'question-1',
        response: {
          ...response,
          answers: [{ questionId: 'duration', value: 'x'.repeat(4001) }],
        },
      }),
    ),
  )
  assert.throws(() =>
    readChatRequest(
      message('Halo', { resume: { streamId: 'stream', afterEventId: 1 } }),
    ),
  )
})

test('body limit counts actual streamed bytes and rejects malformed JSON', async () => {
  assert.deepEqual(
    await readChatBody(
      new Request('http://localhost/api/chat', {
        method: 'POST',
        body: '{"type":"messages"}',
      }),
    ),
    { type: 'messages' },
  )
  await assert.rejects(
    () =>
      readChatBody(
        new Request('http://localhost/api/chat', {
          method: 'POST',
          body: '{broken',
        }),
      ),
    (error: unknown) => error instanceof ChatHttpError && error.status === 400,
  )
  await assert.rejects(
    () =>
      readChatBody(
        new Request('http://localhost/api/chat', {
          method: 'POST',
          body: '🐾'.repeat(16_001),
        }),
      ),
    (error: unknown) => error instanceof ChatHttpError && error.status === 413,
  )
})
