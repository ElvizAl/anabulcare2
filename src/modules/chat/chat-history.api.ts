import { createServerFn } from '@tanstack/react-start'
import { initialMessagesFromMemory } from '@anvia/react'
import { parseAgentInteractionRequest } from '@anvia/core/agent/interactions'
import { z } from 'zod'
import { ensureSession } from '#/lib/auth/auth-session'
import { prisma } from '#/lib/db/prisma'
import { memoryStore } from '#/agents/lib/memory'

export const listChatConversations = createServerFn({ method: 'GET' }).handler(
  async () => {
    const session = await ensureSession()
    const conversations = await prisma.chatConversation.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      select: {
        sessionId: true,
        title: true,
        catId: true,
        cat: { select: { name: true } },
      },
    })
    return conversations.map((conversation) => ({
      id: conversation.sessionId,
      title: conversation.title,
      catId: conversation.catId,
      catName: conversation.cat?.name ?? null,
    }))
  },
)

export const loadChatConversation = createServerFn({ method: 'GET' })
  .validator((data: unknown) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data }) => {
    const session = await ensureSession()
    const conversation = await prisma.chatConversation.findUnique({
      where: {
        userId_sessionId: { userId: session.user.id, sessionId: data.id },
      },
      select: {
        catId: true,
        cat: { select: { name: true } },
        pendingRequest: true,
        pendingExpiresAt: true,
      },
    })
    if (!conversation) throw new Error('Percakapan tidak ditemukan.')
    const messages = await memoryStore.load({
      scope: { sessionId: data.id, userId: session.user.id },
    })
    const expiredInteraction = Boolean(
      conversation.pendingRequest &&
      conversation.pendingExpiresAt &&
      conversation.pendingExpiresAt <= new Date(),
    )
    return {
      messages: initialMessagesFromMemory(messages),
      catId: conversation.catId,
      catName: conversation.cat?.name ?? null,
      pendingInteraction:
        conversation.pendingRequest && !expiredInteraction
          ? parseAgentInteractionRequest(conversation.pendingRequest)
          : null,
      expiredInteraction,
    }
  })
