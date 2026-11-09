import { PrismaMemoryStore } from '@anvia/memory-prisma'
import { prisma } from '#/lib/db/prisma'

export const memoryStore = new PrismaMemoryStore({ client: prisma })
