import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import {
  buildDiseaseDocuments,
  ocrPagesSchema,
} from '../src/agents/rag/diseases.ts'

test('separates two entries sharing a page and preserves continuation pages', () => {
  const documents = buildDiseaseDocuments([
    {
      page: 2,
      text: 'Lanjutan pertama.\n\n**Entri 02 — Penyakit kedua**\n\n**Apa itu:** Isi kedua.',
    },
    {
      page: 1,
      text: '# Pendahuluan\n\n## **Entri 01 — Penyakit pertama**\n\n**Apa itu:** Isi pertama.',
    },
    { page: 3, text: 'Lanjutan kedua.' },
  ])
  assert.equal(documents.length, 2)
  assert.equal(documents[0].metadata.sourcePages, '1,2')
  assert.equal(documents[1].metadata.sourcePages, '2,3')
  assert.equal(documents[0].metadata.diseaseName, 'Penyakit pertama')
  assert.equal(documents[1].metadata.diseaseName, 'Penyakit kedua')
  assert.match(documents[0].text, /\[Halaman 2\]\nLanjutan pertama\./)
  assert.doesNotMatch(documents[0].text, /Pendahuluan|Penyakit kedua/)
  assert.doesNotMatch(documents[1].text, /Lanjutan pertama/)
})

test('rejoins a title split across pages while preserving original OCR text', () => {
  const [document] = buildDiseaseDocuments([
    {
      page: 1,
      text: '**Entri 01 — Disfungsi kognitif (Feline cognitive dysfunction**',
    },
    { page: 2, text: '# **syndrome)**\n\n**Apa itu:** Isi penyakit.' },
  ])
  assert.equal(
    document.metadata.diseaseName,
    'Disfungsi kognitif (Feline cognitive dysfunction syndrome)',
  )
  assert.match(document.text, /\[Halaman 2\]\n# \*\*syndrome\)\*\*/)
})

test('rejects malformed entries, duplicate pages, missing pages, and incomplete entry sequences', () => {
  assert.throws(
    () => buildDiseaseDocuments([{ page: 1, text: 'Tanpa entri.' }]),
    /Tidak ditemukan/,
  )
  assert.throws(
    () => buildDiseaseDocuments([{ page: 1, text: '# Entri 01 — Satu' }]),
    /bagian Apa itu/,
  )
  assert.throws(
    () =>
      buildDiseaseDocuments([
        {
          page: 1,
          text: '# Entri 01 — Satu\n**Apa itu:** Satu\n# Entri 03 — Tiga\n**Apa itu:** Tiga',
        },
      ]),
    /mengharapkan 2/,
  )
  assert.throws(
    () =>
      buildDiseaseDocuments([
        {
          page: 1,
          text: '# Entri 01 — Satu\n**Apa itu:** Satu\n# Entri 01 — Ulang\n**Apa itu:** Ulang',
        },
      ]),
    /ID penyakit duplikat/,
  )
  assert.throws(
    () =>
      buildDiseaseDocuments([
        { page: 1, text: '' },
        { page: 1, text: '' },
      ]),
    /halaman OCR duplikat/,
  )
  assert.throws(
    () =>
      buildDiseaseDocuments([
        { page: 1, text: '' },
        { page: 3, text: '' },
      ]),
    /Halaman OCR tidak berurutan/,
  )
})

test('actual OCR produces 50 complete diseases without losing or mixing source content', async () => {
  const json = await readFile(
    new URL('../src/agents/document/penyakit-pages.json', import.meta.url),
    'utf8',
  )
  const input: unknown = JSON.parse(json)
  const pages = ocrPagesSchema.parse(input)
  const documents = buildDiseaseDocuments(pages)
  assert.equal(documents.length, 50)
  assert.equal(new Set(documents.map((document) => document.id)).size, 50)
  for (const [index, document] of documents.entries()) {
    assert.equal(document.id, `penyakit-${String(index + 1).padStart(2, '0')}`)
    assert.equal((document.text.match(/Entri\s+\d+/g) ?? []).length, 1)
    assert.ok(
      document.text.startsWith(`Penyakit: ${document.metadata.diseaseName}`),
    )
    assert.match(document.text, /\*\*Apa itu:\*\*/)
    assert.match(document.text, /\*\*Sumber utama:\*\*/)
    assert.equal(
      [...document.text.matchAll(/\[Halaman (\d+)\]/g)]
        .map((match) => match[1])
        .join(','),
      document.metadata.sourcePages,
    )
  }
  assert.equal(documents[0].metadata.sourcePages, '1,2')
  assert.equal(documents[31].metadata.sourcePages, '33,34')
  assert.equal(documents[41].metadata.sourcePages, '44,45,46')
  assert.equal(
    documents[41].metadata.diseaseName,
    'Disfungsi kognitif (Feline cognitive dysfunction syndrome)',
  )
  assert.equal(documents[49].metadata.sourcePages, '54,55,56')

  const sourceText = pages.map((page) => page.text).join('\n\n')
  const start = sourceText.indexOf('## **Entri 01')
  assert.ok(start >= 0)
  const normalize = (text: string) => text.replace(/\s+/g, ' ').trim()
  const reconstructed = documents
    .map((document) =>
      document.text
        .replace(/^Penyakit: [^\n]+\nID penyakit: [^\n]+\n\n/, '')
        .replace(/\[Halaman \d+\]\n/g, ''),
    )
    .join('\n\n')
  assert.equal(normalize(reconstructed), normalize(sourceText.slice(start)))
})
