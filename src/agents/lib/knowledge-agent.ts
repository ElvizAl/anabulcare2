import { Agent } from '@anvia/core'
import type { AgentMemoryOptions, AgentToolInput } from '@anvia/core/agent'
import { chatModel } from './model.ts'
import { BASE_INSTRUCTIONS } from './prompt.ts'
import { tracing } from './lens.ts'
import { askFollowup } from '../tool/ask_followup.ts'
import { assessUrgencyTool } from '../tool/assess_urgency.ts'
import { gradeEvidenceTool } from '../tool/grade_evidence.ts'
import { createSearchPenyakit } from '../tool/search_knowledge.ts'
import { embeddingModel } from '../rag/embedding.ts'
import { store } from '../rag/store.ts'

const searchPenyakit = createSearchPenyakit({ store, model: embeddingModel })

// Chat and document evaluation share the model, instructions, and knowledge tools.
// Profile lookup and persistent memory are supplied only by the chat server.
export function createKnowledgeAgent(
  options: {
    profileTool?: AgentToolInput
    memory?: AgentMemoryOptions
    instructionsSuffix?: string
  } = {},
) {
  return new Agent({
    id: 'anabulcare-rag',
    name: 'Asisten Kesehatan Kucing',
    model: chatModel,
    instructions: [BASE_INSTRUCTIONS, options.instructionsSuffix]
      .filter(Boolean)
      .join('\n'),
    ...(tracing
      ? { observability: { observers: { tracing }, primaryTrace: 'tracing' } }
      : {}),
    tools: [
      ...(options.profileTool ? [options.profileTool] : []),
      askFollowup,
      assessUrgencyTool,
      searchPenyakit,
      gradeEvidenceTool,
    ],
    memory: options.memory,
    maxTurns: 8,
  })
}
