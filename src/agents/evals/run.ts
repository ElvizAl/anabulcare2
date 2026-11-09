import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { faithfulness, formatEvalResult, runEvalCli } from '@anvia/core/evals'
import { cases } from './cases.ts'
import { validateEvalCases } from './validate.ts'
import { createEvalTarget } from './target.ts'
import { errorMessage } from '../lib/errors.ts'

async function main() {
  const args = process.argv.slice(2)
  if (
    args.length > 1 ||
    (args[0] &&
      args[0] !== '--list' &&
      !cases.some((item) => item.id === args[0]))
  ) {
    throw new Error('Gunakan: bun run eval [case-id | --list]')
  }
  const source = await readFile(
    new URL('../document/penyakit-pages.json', import.meta.url),
    'utf8',
  )
  validateEvalCases(cases, JSON.parse(source))
  if (args[0] === '--list') {
    for (const item of cases)
      console.log(
        `${item.id} | ${item.metadata.diseaseId} | halaman ${item.metadata.sourcePages.join(', ')}`,
      )
    return
  }
  const { createKnowledgeAgent } = await import('../lib/knowledge-agent.ts')
  const { judgeModel } = await import('../lib/model.ts')
  const { lensClient } = await import('../lib/lens.ts')
  const { lensEval } = await import('./lens.ts')
  try {
    const target = createEvalTarget(
      createKnowledgeAgent({
        instructionsSuffix:
          'Mode tanya-jawab dokumen: input adalah pertanyaan edukasi, bukan laporan pasien. Jangan mengasumsikan ada pasien atau meminta profil, triase pasien, maupun follow-up klinis. Gunakan cari_penyakit dan grade_evidence sebelum menjawab berdasarkan dokumen.',
      }),
    )
    type Output = Awaited<ReturnType<typeof target>>
    const result = await runEvalCli({
      name: 'anabulcare-faithfulness',
      cases,
      caseIds: args[0] ? [args[0]] : undefined,
      target,
      metrics: [
        faithfulness<string, Output, string>({
          model: judgeModel,
          threshold: 0.7,
          actual: ({ output }) => output.output,
          retrievalContext: ({ output }) => output.retrievalContext,
        }),
      ],
      concurrency: 1,
      caseTimeoutMs: 180_000,
      maxValueLength: 300,
      exitCode: true,
      reporters: lensEval ? [lensEval] : [],
      run: {
        datasetName: 'penyakit-document-qa',
        datasetVersion: createHash('sha256').update(source).digest('hex'),
        metadata: {
          metricImplementation: 'anvia-built-in',
          threshold: 0.7,
          mode: 'document-qa',
          judgeModel: judgeModel.modelId,
        },
      },
      onProgress: (event) => {
        if (event.type === 'case-start') console.log(`Mulai: ${event.case.id}`)
        if (event.type === 'case-complete')
          console.log(
            `Selesai: ${event.result.case.id} — ${event.result.outcome}`,
          )
      },
    })
    await mkdir('.evals', { recursive: true })
    const reportPath = `.evals/${result.run.id}.json`
    await writeFile(
      reportPath,
      errorMessage(new Error(formatEvalResult(result, { format: 'json' }))),
    )
    console.log(`Laporan lengkap: ${reportPath}`)
    if (result.reporterErrors.length) {
      console.error('Pelaporan Lens gagal; lihat konfigurasi dan koneksi Lens.')
      process.exitCode = 2
    }
  } finally {
    await lensClient?.close()
  }
}

main().catch((error) => {
  console.error(`Eval gagal: ${errorMessage(error)}`)
  process.exitCode = 2
})
