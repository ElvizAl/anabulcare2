import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { prisma } from '#/lib/db/prisma'
import { admin } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { signUpSchema } from '#/modules/auth/auth.schema'

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: false,
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'USER',
        input: false,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // Better Auth admin plugin sends lowercase "user"/"admin",
          // but Prisma enum Role expects "USER"/"ADMIN"
          const raw = (user as Record<string, unknown>).role
          const normalized =
            typeof raw === 'string' ? raw.toUpperCase() : 'USER'

          return {
            data: {
              ...user,
              role: normalized as 'USER' | 'ADMIN',
            },
          }
        },
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day (update session once per day)
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5, // 5 minutes cache in cookie
    },
  },

  hooks: {
    before: createAuthMiddleware(async (context) => {
      if (context.path !== '/sign-up/email') return
      const result = signUpSchema.safeParse(context.body)
      if (!result.success) {
        throw new APIError('BAD_REQUEST', {
          message: result.error.issues[0].message,
        })
      }
      return { context: { body: { ...context.body, ...result.data } } }
    }),
  },
  plugins: [
    admin({ defaultRole: 'USER', adminRoles: ['ADMIN'] }),
    tanstackStartCookies(),
  ],
})
