import { Agent } from '@anvia/core'
import { chatModel } from './model.ts'
import { BASE_INSTRUCTIONS } from './prompt.ts'
import { tracing } from './lens.ts'
import { askFollowup } from '../tool/ask_followup.ts'
import { assessUrgencyTool } from '../tool/assess_urgency.ts'
import { gradeEvidenceTool } from '../tool/grade_evidence.ts'
import { createSearchPenyakit } from '../tool/search_knowledge.ts'
import { embeddingModel } from '../rag/embedding.ts'
import { store } from '../rag/store.ts'
import { memoryStore } from './memory.ts'
import { createGetCatProfileTool } from '../tool/get_cat_profile.ts'

const searchPenyakit = createSearchPenyakit({ store, model: embeddingModel })

export function createRagAgent(userId: string, catId: string) {
  return new Agent({
    id: 'anabulcare-rag',
    name: 'Asisten Kesehatan Kucing',
    model: chatModel,
    instructions: BASE_INSTRUCTIONS,
    ...(tracing
      ? { observability: { observers: { tracing }, primaryTrace: 'tracing' } }
      : {}),
    tools: [
      createGetCatProfileTool(userId, catId),
      askFollowup,
      assessUrgencyTool,
      searchPenyakit,
      gradeEvidenceTool,
    ],
    memory: { store: memoryStore, savePolicy: 'turn' },
    maxTurns: 8,
  })
}
