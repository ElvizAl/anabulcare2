import type { Agent } from '@anvia/core'
import type { EvalTargetContext } from '@anvia/core/evals'
import { extractRetrievalContext } from './context.ts'

export function createEvalTarget(agent: Pick<Agent, 'generate'>) {
  return async (
    input: string,
    _testCase: unknown,
    context?: EvalTargetContext,
  ) => {
    const response = await agent.generate({
      prompt: input,
      abortSignal: context?.signal,
    })
    if (response.type !== 'response')
      throw new Error(
        `Agent menghasilkan ${response.type}; belum ada jawaban final.`,
      )
    const retrievalContext = extractRetrievalContext(response.messages)
    if (!retrievalContext.length)
      throw new Error(
        'Hasil cari_penyakit kosong; faithfulness tidak dapat dinilai.',
      )
    if (!response.output.trim()) throw new Error('Jawaban agent kosong.')
    return {
      output: response.output,
      retrievalContext,
      usage: response.usage,
      trace: response.trace?.traceId
        ? { traceId: response.trace.traceId, observer: 'tracing' }
        : undefined,
    }
  }
}
