export function errorMessage(error: unknown) {
  let message =
    error instanceof Error ? error.message : 'Kesalahan tidak diketahui.'
  for (const key of [
    'SUMOPOD_API_KEY',
    'QDRANT_API_KEY',
    'OPENAI_API_KEY',
    'EVAL_API_KEY',
    'ANVIA_LENS_SECRET_KEY',
  ]) {
    const secret = process.env[key]
    if (secret) message = message.replaceAll(secret, '[REDACTED]')
  }
  return message
}
