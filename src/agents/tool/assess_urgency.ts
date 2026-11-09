import { createTool } from '@anvia/core'
import { z } from 'zod'

// Checklist terbatas, bukan diagnosis atau triase klinis lengkap.
// https://www.vet.cornell.edu/hospitals/services/emergency-and-critical-care-0
const signs = {
  breathing_difficulty: 'Kesulitan bernapas',
  unconscious_or_collapsed: 'Tidak sadar, tidak responsif, atau kolaps',
  seizures: 'Kejang',
  difficulty_urinating: 'Sulit atau tidak bisa buang air kecil',
  suspected_poisoning: 'Dugaan menelan racun atau obat',
  severe_bleeding_or_trauma: 'Perdarahan berat atau trauma',
} as const

const observationSchema = z.object({
  sign: z.enum(
    Object.keys(signs) as [keyof typeof signs, ...(keyof typeof signs)[]],
  ),
  state: z.enum(['present', 'absent', 'unknown']),
  userQuote: z
    .string()
    .trim()
    .min(1)
    .describe(
      'Kutipan pengguna yang mendasari status. Untuk unknown, tulis belum ditanyakan.',
    ),
})

const inputSchema = z.object({
  observations: z
    .array(observationSchema)
    .max(6)
    .refine(
      (items) => new Set(items.map((item) => item.sign)).size === items.length,
      'Setiap tanda hanya boleh disebut sekali.',
    ),
})

export function assessUrgency(input: z.input<typeof inputSchema>) {
  const { observations } = inputSchema.parse(input)
  const present = observations.filter((item) => item.state === 'present')
  const unknown = (Object.keys(signs) as (keyof typeof signs)[]).filter(
    (sign) =>
      !observations.some(
        (item) => item.sign === sign && item.state !== 'unknown',
      ),
  )

  return {
    level: present.length
      ? 'emergency'
      : unknown.length
        ? 'needs_clarification'
        : 'no_listed_red_flags_reported',
    reasons: present.map((item) => ({
      sign: signs[item.sign],
      userQuote: item.userQuote,
    })),
    unknownSigns: unknown.map((sign) => signs[sign]),
    nextAction: present.length
      ? 'Sarankan segera ke dokter hewan. Jangan menunggu RAG atau pertanyaan tambahan.'
      : 'Lanjutkan pengumpulan informasi yang relevan. Tidak ditemukannya tanda pada checklist ini tidak berarti aman atau boleh menunda pemeriksaan.',
    source:
      'https://www.vet.cornell.edu/hospitals/services/emergency-and-critical-care-0',
  }
}

export const assessUrgencyTool = createTool({
  name: 'assess_urgency',
  description:
    'Periksa checklist tanda darurat dari pernyataan pengguna. Jangan mengubah gejala yang belum ditanyakan menjadi absent. Hasil bergantung pada ketepatan pemetaan LLM dan bukan triase klinis lengkap.',
  inputSchema,
  execute: assessUrgency,
})
