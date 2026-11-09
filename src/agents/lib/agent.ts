import { createKnowledgeAgent } from './knowledge-agent.ts'
import { memoryStore } from './memory.ts'
import { createGetCatProfileTool } from '../tool/get_cat_profile.ts'

export function createRagAgent(userId: string, catId: string) {
  return createKnowledgeAgent({
    profileTool: createGetCatProfileTool(userId, catId),
    memory: { store: memoryStore, savePolicy: 'turn' },
  })
}
