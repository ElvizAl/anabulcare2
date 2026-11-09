import { lensClient } from '../lib/lens.ts'

export const lensEval = lensClient?.evalReporter({
  publishInvalid: true,
  includePayloads: true,
  includeMetadata: true,
  onMissingTrace: 'emit',
})
