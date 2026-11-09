import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { isQuestionTool } from '@anvia/core/tool'
import {
  InMemoryVectorStore,
  ingestVectorDocuments,
} from '@anvia/core/vector-store'
import type { TextDocument } from '@anvia/core/documents'
import type { EmbeddingModel } from '@anvia/core/embeddings'
import { askFollowup } from '../src/agents/tool/ask_followup.ts'
import {
  assessUrgency,
  assessUrgencyTool,
} from '../src/agents/tool/assess_urgency.ts'
import {
  gradeEvidence,
  gradeEvidenceTool,
} from '../src/agents/tool/grade_evidence.ts'
import { createSearchPenyakit } from '../src/agents/tool/search_knowledge.ts'
import { ocrPagesSchema, RAG_SOURCE } from '../src/agents/rag/diseases.ts'

test('follow-up tool uses an Agent interaction instead of fabricating answers', async () => {
  assert.equal(isQuestionTool(askFollowup), true)
  assert.equal(askFollowup.name, 'ask_followup')
  await assert.rejects(
    async () =>
      askFollowup.call({
        questions: [
          { id: 'duration', text: 'Sejak kapan gejalanya?', allowCustom: true },
        ],
      }),
    /Agent interaction/,
  )
})

test('unknown or denied observations never imply the cat is safe', () => {
  const empty = assessUrgency({ observations: [] })
  assert.equal(empty.level, 'needs_clarification')
  assert.equal(empty.unknownSigns.length, 6)
  const absent = assessUrgency({
    observations: [
      { sign: 'seizures', state: 'absent', userQuote: 'Tidak kejang.' },
    ],
  })
  assert.equal(absent.level, 'needs_clarification')
  assert.equal(absent.reasons.length, 0)
})

test('urgency tool escalates a reported red flag and rejects duplicate observations', async () => {
  const result = await assessUrgencyTool.call({
    observations: [
      {
        sign: 'breathing_difficulty',
        state: 'present',
        userQuote: 'Kucing saya sulit bernapas.',
      },
    ],
  })
  assert.equal(result.level, 'emergency')
  assert.equal(result.reasons.length, 1)
  assert.match(result.nextAction, /Jangan menunggu RAG/)
  await assert.rejects(async () =>
    assessUrgencyTool.call({
      observations: [
        { sign: 'seizures', state: 'absent', userQuote: 'Tidak kejang.' },
        { sign: 'seizures', state: 'present', userQuote: 'Kejang.' },
      ],
    }),
  )
})

test('an entirely negative checklist does not label the cat safe', () => {
  const result = assessUrgency({
    observations: [
      {
        sign: 'breathing_difficulty',
        state: 'absent',
        userQuote: 'Tidak sulit bernapas.',
      },
      {
        sign: 'unconscious_or_collapsed',
        state: 'absent',
        userQuote: 'Tidak pingsan.',
      },
      { sign: 'seizures', state: 'absent', userQuote: 'Tidak kejang.' },
      {
        sign: 'difficulty_urinating',
        state: 'absent',
        userQuote: 'Tidak sulit kencing.',
      },
      {
        sign: 'suspected_poisoning',
        state: 'absent',
        userQuote: 'Tidak ada dugaan keracunan.',
      },
      {
        sign: 'severe_bleeding_or_trauma',
        state: 'absent',
        userQuote: 'Tidak ada perdarahan atau trauma.',
      },
    ],
  })
  assert.equal(result.level, 'no_listed_red_flags_reported')
  assert.match(result.nextAction, /tidak berarti aman/)
})

test('evidence tool verifies source quotes and page numbers, not claim meaning', async () => {
  const json = await readFile(
    new URL('../src/agents/document/penyakit-pages.json', import.meta.url),
    'utf8',
  )
  const input: unknown = JSON.parse(json)
  const pages = ocrPagesSchema.parse(input)
  const quote = pages[0].text.trim().slice(0, 60)
  const reference = { page: pages[0].page, quote }
  const verified = await gradeEvidenceTool.call({
    evidence: [{ claim: 'Klaim uji kutipan', references: [reference] }],
  })
  assert.equal(verified.grade, 'quotes_verified')
  assert.match(verified.limitation ?? '', /Tidak menilai kebenaran medis/)
  const wrongPage = await gradeEvidence({
    evidence: [
      {
        claim: 'Klaim uji halaman',
        references: [{ ...reference, page: 999999 }],
      },
    ],
  })
  assert.equal(wrongPage.grade, 'insufficient')
  const fabricated = await gradeEvidence({
    evidence: [
      {
        claim: 'Klaim uji kutipan buatan',
        references: [
          {
            page: pages[0].page,
            quote: 'Kutipan sintetis ini tidak terdapat dalam dokumen sumber.',
          },
        ],
      },
    ],
  })
  assert.equal(fabricated.grade, 'insufficient')
  const partial = await gradeEvidence({
    evidence: [
      { claim: 'Klaim pertama', references: [reference] },
      { claim: 'Klaim kedua', references: [] },
    ],
  })
  assert.equal(partial.grade, 'partial')
})

test('search tool returns at most five default candidates and excludes other sources', async () => {
  const store = new InMemoryVectorStore<TextDocument>({ dimensions: 3 })
  const model: EmbeddingModel = {
    provider: 'fixture',
    modelId: 'fixture',
    dimensions: 3,
    async embedTexts(texts) {
      return texts.map((document) => ({ document, vector: [1, 0, 0] }))
    },
  }
  await ingestVectorDocuments({
    store,
    embeddingModel: model,
    chunking: { strategy: 'none' },
    documents: [
      ...Array.from({ length: 7 }, (_, index) => ({
        id: `fixture-${index}`,
        text: `[Halaman ${index + 1}]\nDokumen penyakit sintetis.`,
        metadata: {
          source: RAG_SOURCE,
          diseaseId: `fixture-${index}`,
          diseaseName: `Penyakit uji ${index}`,
          sourcePages: String(index + 1),
        },
      })),
      {
        id: 'other-source',
        text: 'Dokumen lain.',
        metadata: {
          source: 'other-source',
          diseaseId: 'other',
          diseaseName: 'Lain',
          sourcePages: '1',
        },
      },
    ],
  })
  const tool = createSearchPenyakit({ store, model })
  assert.equal(tool.name, 'cari_penyakit')
  const results = await tool.call({ query: 'gejala sintetis' })
  assert.equal(results.length, 5)
  assert.ok(results.every((result) => result.metadata?.source === RAG_SOURCE))
  assert.ok(
    results.every((result) => result.document.text.includes('[Halaman ')),
  )
  await assert.rejects(async () => tool.call({ query: '' }))
})
