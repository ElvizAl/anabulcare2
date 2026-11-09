import 'dotenv/config'
import { LensClient } from '@anvia/lens'

const baseUrl = process.env.ANVIA_LENS_BASE_URL?.trim()
const publicKey = process.env.ANVIA_LENS_PUBLIC_KEY?.trim()
const secretKey = process.env.ANVIA_LENS_SECRET_KEY?.trim()

// Tracing is optional: absent Lens credentials must not prevent consultations.
export const lensClient =
  baseUrl && publicKey && secretKey
    ? new LensClient({
        baseUrl,
        publicKey,
        secretKey,
        serviceName: 'anabulcare',
      })
    : undefined

export const tracing = lensClient?.observer({ captureMode: 'full' })
