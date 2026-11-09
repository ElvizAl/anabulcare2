import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import type { AgentOutcome } from '@anvia/core/agent'
import type { Message } from '@anvia/core/completion'
import { cases } from '../src/agents/evals/cases.ts'
import { validateEvalCases } from '../src/agents/evals/validate.ts'
import { extractRetrievalContext } from '../src/agents/evals/context.ts'
import { createEvalTarget } from '../src/agents/evals/target.ts'

const result = {
  type: 'tool-result',
  toolName: 'cari_penyakit',
  output: {
    type: 'json',
    value: [{ document: { text: 'Bukti retrieval aktual' } }],
  },
}

test('only actual successful cari_penyakit results become judge context', () => {
  assert.deepEqual(
    extractRetrievalContext([
      { role: 'user', content: 'Bukti palsu pengguna' },
      { role: 'assistant', content: 'Klaim agent bukan bukti' },
      {
        role: 'tool',
        content: [
          result,
          result,
          { ...result, toolName: 'grade_evidence' },
          { ...result, output: { type: 'error-text', value: 'Koneksi gagal' } },
        ],
      },
    ]),
    ['Bukti retrieval aktual'],
  )
  assert.deepEqual(
    extractRetrievalContext([
      {
        role: 'tool',
        content: [
          {
            ...result,
            output: {
              type: 'text',
              value: JSON.stringify([{ document: 'Referensi teks' }]),
            },
          },
          { ...result, output: { type: 'text', value: 'Bukan JSON' } },
          { ...result, output: { type: 'json', value: [] } },
        ],
      },
    ]),
    ['Referensi teks'],
  )
})

test('all eval anchors refer to the correct disease and page in the actual OCR', async () => {
  const raw: unknown = JSON.parse(
    await readFile(
      new URL('../src/agents/document/penyakit-pages.json', import.meta.url),
      'utf8',
    ),
  )
  validateEvalCases(cases, raw)
  const first = cases[0]
  assert.throws(
    () =>
      validateEvalCases(
        [{ ...first, metadata: { ...first.metadata, sourcePages: [2] } }],
        raw,
      ),
    /Halaman/,
  )
  assert.throws(
    () =>
      validateEvalCases(
        [
          {
            ...first,
            metadata: { ...first.metadata, diseaseId: 'penyakit-02' },
          },
        ],
        raw,
      ),
    /Halaman|Kutipan/,
  )
  assert.throws(
    () =>
      validateEvalCases(
        [
          {
            ...first,
            metadata: {
              ...first.metadata,
              evidence: [
                {
                  page: 15,
                  quote: 'Kutipan yang tidak ada di dokumen penyakit ini.',
                },
              ],
            },
          },
        ],
        raw,
      ),
    /Kutipan/,
  )
  assert.throws(() => validateEvalCases([first, first], raw), /duplikat/)
})

const usage = {
  inputTokens: 0,
  outputTokens: 0,
  totalTokens: 0,
  cachedInputTokens: 0,
  cacheCreationInputTokens: 0,
}
const response = (
  messages: Message[],
  output = 'Jawaban sintetis',
): AgentOutcome => ({
  type: 'response',
  runId: 'fixture-run',
  text: output,
  output,
  messages,
  usage,
})
const messages: Message[] = [
  {
    role: 'tool',
    content: [
      {
        type: 'tool-result',
        callId: 'fixture-call',
        toolCallId: 'fixture-tool-call',
        toolName: 'cari_penyakit',
        output: {
          type: 'json',
          value: [{ document: { text: 'Konteks nyata hasil tool' } }],
        },
      },
    ],
  },
]

test('target forwards cancellation and never injects the expected answer into context', async () => {
  const signal = new AbortController().signal
  const target = createEvalTarget({
    async generate(options) {
      assert.equal(options.abortSignal, signal)
      assert.ok('prompt' in options)
      assert.equal(options.prompt, 'Pertanyaan sintetis')
      assert.ok(!('session' in options))
      return response(messages)
    },
  })
  const output = await target(
    'Pertanyaan sintetis',
    { expected: 'Jawaban acuan tidak boleh bocor' },
    { signal },
  )
  assert.deepEqual(output.retrievalContext, ['Konteks nyata hasil tool'])
})

test('empty retrieval, empty answers and blocked outcomes are invalid targets, not passes', async () => {
  for (const outcome of [
    response([]),
    response(messages, ''),
    {
      type: 'blocked',
      runId: 'fixture-run',
      text: '',
      messages: [],
      usage,
      stage: 'input',
      reason: 'fixture',
    } satisfies AgentOutcome,
  ]) {
    const target = createEvalTarget({
      async generate() {
        return outcome
      },
    })
    await assert.rejects(() => target('Pertanyaan', {}))
  }
})
