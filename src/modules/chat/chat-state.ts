import { randomUUID } from 'node:crypto'
import {
  assertAgentInteractionResponse,
  parseAgentContinuation,
} from '@anvia/core/agent/interactions'
import type {
  AgentContinuation,
  AgentInteractionResponse,
} from '@anvia/core/agent/interactions'
import { Prisma } from '#/generated/prisma/client'
import { prisma } from '#/lib/db/prisma'
import { ChatHttpError } from './chat-request'
import type { readChatRequest } from './chat-request'

type RunInput =
  | { prompt: string; session: { sessionId: string; userId: string } }
  | { continuation: AgentContinuation; response: AgentInteractionResponse }

export async function claimChatRun(
  userId: string,
  input: ReturnType<typeof readChatRequest>,
) {
  const now = new Date()
  const conversation =
    input.kind === 'message'
      ? await bindConversation(userId, input)
      : await prisma.chatConversation.findFirst({
          where: { userId, pendingInteractionId: input.interactionId },
        })
  if (!conversation)
    throw new ChatHttpError(404, 'Percakapan atau pertanyaan tidak ditemukan.')
  const cat =
    conversation.catId &&
    (await prisma.cat.findFirst({
      where: { id: conversation.catId, userId },
      select: { id: true },
    }))
  if (!cat)
    throw new ChatHttpError(
      404,
      'Profil kucing tidak tersedia. Mulai chat baru.',
    )

  let runInput: RunInput
  if (input.kind === 'message') {
    if (conversation.pendingInteractionId)
      throw new ChatHttpError(
        409,
        'Jawab pertanyaan yang menunggu atau mulai chat baru.',
      )
    runInput = {
      prompt: input.prompt,
      session: { sessionId: conversation.sessionId, userId },
    }
  } else {
    if (!conversation.pendingExpiresAt || conversation.pendingExpiresAt <= now)
      throw new ChatHttpError(410, 'Pertanyaan kedaluwarsa. Mulai chat baru.')
    const continuation = parseAgentContinuation(
      conversation.pendingContinuation,
    )
    try {
      if (continuation.interaction.id !== input.interactionId)
        throw new Error('Interaction mismatch')
      assertAgentInteractionResponse(continuation.interaction, input.response)
    } catch {
      throw new ChatHttpError(
        400,
        'Jawaban tidak sesuai pertanyaan yang menunggu.',
      )
    }
    runInput = { continuation, response: input.response }
  }

  const runToken = randomUUID()
  const claimed = await prisma.chatConversation.updateMany({
    where: {
      id: conversation.id,
      userId,
      pendingInteractionId:
        input.kind === 'response' ? input.interactionId : null,
      OR: [{ runToken: null }, { runExpiresAt: { lt: now } }],
    },
    data: {
      runToken,
      runExpiresAt: new Date(now.getTime() + 10 * 60_000),
      ...(input.kind === 'response'
        ? {
            pendingInteractionId: null,
            pendingContinuation: Prisma.DbNull,
            pendingRequest: Prisma.DbNull,
            pendingExpiresAt: null,
          }
        : {}),
    },
  })
  if (claimed.count !== 1)
    throw new ChatHttpError(
      409,
      'Percakapan sedang diproses atau jawaban sudah dikirim.',
    )
  return {
    conversationId: conversation.id,
    userId,
    catId: cat.id,
    runToken,
    runInput,
  }
}

async function bindConversation(
  userId: string,
  input: Extract<ReturnType<typeof readChatRequest>, { kind: 'message' }>,
) {
  const cat = await prisma.cat.findFirst({
    where: { id: input.catId, userId },
    select: { id: true },
  })
  if (!cat) throw new ChatHttpError(404, 'Kucing tidak ditemukan.')
  const conversation = await prisma.chatConversation.upsert({
    where: { userId_sessionId: { userId, sessionId: input.sessionId } },
    create: {
      userId,
      sessionId: input.sessionId,
      catId: cat.id,
      title: input.prompt.slice(0, 80),
    },
    update: {},
  })
  if (conversation.catId !== cat.id)
    throw new ChatHttpError(
      409,
      'Kucing percakapan ini tidak bisa diganti. Mulai chat baru.',
    )
  return conversation
}

type ClaimedRun = Awaited<ReturnType<typeof claimChatRun>>

export async function saveChatInteraction(
  run: ClaimedRun,
  continuation: AgentContinuation,
) {
  const pendingContinuation: Prisma.InputJsonValue = JSON.parse(
    JSON.stringify(continuation),
  )
  const pendingRequest: Prisma.InputJsonValue = JSON.parse(
    JSON.stringify(continuation.interaction),
  )
  const saved = await prisma.chatConversation.updateMany({
    where: {
      id: run.conversationId,
      userId: run.userId,
      runToken: run.runToken,
    },
    data: {
      pendingInteractionId: continuation.interaction.id,
      pendingContinuation,
      pendingRequest,
      pendingExpiresAt: new Date(Date.now() + 24 * 60 * 60_000),
    },
  })
  if (saved.count !== 1)
    throw new Error('Percakapan tidak lagi dimiliki proses ini.')
}

export async function releaseChatRun(run: ClaimedRun) {
  await prisma.chatConversation.updateMany({
    where: {
      id: run.conversationId,
      userId: run.userId,
      runToken: run.runToken,
    },
    data: { runToken: null, runExpiresAt: null },
  })
}
