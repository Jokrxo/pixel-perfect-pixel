import { createOpenAI } from "@ai-sdk/openai";
import { jsonSchema, Output, streamText } from "ai";

import { createLovableAiGatewayRunIdFetch } from "./run-id";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";
const MODEL = "openai/gpt-6-astra";

export class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

/**
 * One-shot structured AI call through the Lovable AI Gateway (Responses API).
 * Streams internally and resolves to the parsed, schema-validated object.
 * Server-only: reads LOVABLE_API_KEY from the environment per request.
 */
export async function generateStructured<T>(config: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  schemaName: string;
}): Promise<T> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    throw new AiUnavailableError("AI is not configured for this app yet.");
  }

  const runIdFetch = createLovableAiGatewayRunIdFetch(undefined);
  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const result = streamText({
    model: provider.responses(MODEL),
    system: config.system,
    messages: [{ role: "user", content: config.prompt }],
    output: Output.object({
      schema: jsonSchema<T>(config.schema as Parameters<typeof jsonSchema<T>>[0]),
      name: config.schemaName,
    }),
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "medium",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  return await result.output;
}

/**
 * One-shot free-text AI call (markdown coaching feedback). Streams internally
 * and resolves to the final text.
 */
export async function generateText(config: {
  system: string;
  prompt: string;
}): Promise<string> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    throw new AiUnavailableError("AI is not configured for this app yet.");
  }

  const runIdFetch = createLovableAiGatewayRunIdFetch(undefined);
  const provider = createOpenAI({
    baseURL: GATEWAY_URL,
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const result = streamText({
    model: provider.responses(MODEL),
    system: config.system,
    messages: [{ role: "user", content: config.prompt }],
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "medium",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  return await result.text;
}
