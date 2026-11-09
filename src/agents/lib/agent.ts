import { Agent } from "@anvia/core";
import { chatModel } from "./model";
import { BASE_INSTRUCTIONS } from "./prompt";
import { tracing } from "./lens";

export const assistantAgent = new Agent({
  id: "assisten Pendektesi kucing",
  name: "Asisten Kesehatan Kucing",
  model: chatModel,
  instructions: BASE_INSTRUCTIONS,
  observability: {
    observers: { tracing },
    primaryTrace: "tracing",
  },
  tools: [],
  maxTurns: 8,
});
