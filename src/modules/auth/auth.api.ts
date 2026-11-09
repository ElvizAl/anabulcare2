import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { APIError } from 'better-auth/api'
import { loginSchema, registerSchema } from './auth.schema'
import { auth } from '#/lib/auth/auth'
import { dbMiddleware } from '#/middleware/db.middleware'

export const registerServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => registerSchema.parse(data))
  .middleware([dbMiddleware])
  .handler(async ({ data, context }) => {
    try {
      const existingUser = await context.db.user.findUnique({
        where: { email: data.email },
      })
      if (existingUser) {
        return {
          success: false,
          message: 'Email sudah digunakan, silakan gunakan email lain.',
        }
      }
      await auth.api.signUpEmail({
        headers: getRequestHeaders(),
        body: { name: data.name, email: data.email, password: data.password },
      })
      return {
        success: true,
        message: 'Registrasi berhasil. Silakan masuk ke akunmu.',
      }
    } catch (error) {
      if (error instanceof APIError && error.statusCode < 500) {
        return {
          success: false,
          message: 'Registrasi gagal. Periksa data atau gunakan email lain.',
        }
      }
      console.error(
        'Registration failed:',
        error instanceof Error ? error.name : 'UnknownError',
      )
      return {
        success: false,
        message: 'Registrasi belum berhasil. Silakan coba lagi.',
      }
    }
  })

export const loginServerFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => loginSchema.parse(data))
  .middleware([dbMiddleware])
  .handler(async ({ data, context }) => {
    try {
      const user = await context.db.user.findUnique({
        where: { email: data.email },
      })
      if (!user)
        return { success: false, message: 'Email atau kata sandi salah.' }

      await auth.api.signInEmail({
        headers: getRequestHeaders(),
        body: { email: data.email, password: data.password },
      })
      return { success: true, message: 'Login berhasil' }
    } catch (error) {
      if (error instanceof APIError && error.statusCode < 500) {
        return { success: false, message: 'Email atau kata sandi salah.' }
      }
      console.error(
        'Login failed:',
        error instanceof Error ? error.name : 'UnknownError',
      )
      return {
        success: false,
        message: 'Login belum berhasil. Silakan coba lagi.',
      }
    }
  })
