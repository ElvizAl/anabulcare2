import { createQuestionTool } from '@anvia/core'

export const askFollowup = createQuestionTool({
  name: 'ask_followup',
  description:
    'Minta jawaban pengguna untuk 1–2 pertanyaan penting yang belum diketahui, misalnya durasi gejala, nafsu makan, atau tanda bahaya. Jangan mengulang pertanyaan yang sudah dijawab. Jangan menunda rujukan darurat. Gunakan pertanyaan bahasa Indonesia dan izinkan jawaban bebas atau tidak tahu.',
})
