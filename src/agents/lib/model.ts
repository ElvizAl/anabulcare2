import { OpenAIClient } from "@anvia/openai";
import { QdrantClient } from "@qdrant/js-client-rest";
import { QdrantVectorClient } from "@anvia/qdrant";
import "dotenv/config";

const client = new OpenAIClient({
  apiKey: process.env.OPENAI_API_KEY!,
  baseUrl: process.env.OPENAI_BASE_URL!,
});

export const chatModel = client.completionModel({
  modelId: process.env.OPENAI_MODEL!,
  api: "chat",
});

const judgeClient = new OpenAIClient({
  apiKey: process.env.OPENAI_API_KEY!,
  baseUrl: process.env.OPENAI_BASE_URL!,
});

export const judgeModel = judgeClient.completionModel({
  modelId: process.env.EVAL_MODEL!,
  api: "chat",
});

export const qdrantClient = new QdrantClient({
  url: process.env.QDRANT_URL!,
  apiKey: process.env.QDRANT_API_KEY!,
});

export const qdrant = new QdrantVectorClient({ client: qdrantClient });