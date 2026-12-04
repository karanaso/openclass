import { z } from "zod";
import zodToJsonSchema from "zod-to-json-schema";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";
import {
  buildPrompt,
  buildResourceSuggestionPrompt,
  buildSummaryPrompt,
  buildTopicsPrompt,
} from "./prompts";
import type {
  ContentProvider,
  GenerationInput,
  LessonContextInput,
  ProviderResult,
  ResourceSuggestionInput,
} from "./provider";
import {
  cardsArtifactSchema,
  questionsArtifactSchema,
  resourceSuggestionsArtifactSchema,
  summaryArtifactSchema,
  topicsArtifactSchema,
  type RawCard,
  type RawQuestion,
  type RawResourceSuggestion,
  type RawSummary,
  type RawTopics,
} from "./schemas";

export function strictify(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strictify);
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(object)) {
      result[key] = strictify(child);
    }
    if (result.not && typeof result.not === "object" && Object.keys(result.not as object).length === 0) {
      delete result.not;
    }
    const anyOf = result.anyOf;
    if (Array.isArray(anyOf)) {
      const cleaned = anyOf.filter(
        (item) => !(item && typeof item === "object" && Object.keys(item as object).length === 0),
      );
      if (cleaned.length === 1 && Object.keys(result).length === 1) {
        return cleaned[0];
      }
      result.anyOf = cleaned;
    }
    if (result.type === "object" && result.properties && typeof result.properties === "object") {
      result.additionalProperties = false;
      const properties = result.properties as Record<string, unknown>;
      result.required = Object.keys(properties);
    }
    return result;
  }
  return value;
}

export function extractOutputText(data: Record<string, unknown>): string {
  if (typeof data.output_text === "string" && data.output_text.length > 0) return data.output_text;
  const output = data.output as Array<{ content?: Array<{ type?: string; text?: string }> }> | undefined;
  return (output ?? [])
    .flatMap((item) => item.content ?? [])
    .filter((item) => item.type === "output_text" && typeof item.text === "string")
    .map((item) => item.text!)
    .join("");
}

export class OpenAIContentProvider implements ContentProvider {
  private async call<T>(
    name: string,
    schema: z.ZodType<T>,
    prompt: { system: string; user: string },
    model = getEnv().OPENAI_TEXT_MODEL,
  ): Promise<{ parsed: T; model: string; inputTokens: number; outputTokens: number }> {
    const env = getEnv();
    if (!env.OPENAI_API_KEY) {
      throw new AppError("missing_openai_key", "OPENAI_API_KEY is not configured", 500);
    }

    const jsonSchema = strictify(zodToJsonSchema(schema, { target: "jsonSchema7", $refStrategy: "none" }));
    // Reasoning models reject sampling parameters such as temperature unless effort is none.
    const body = {
      model,
      input: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
      max_output_tokens: 16_000,
      text: {
        format: {
          type: "json_schema",
          name,
          strict: true,
          schema: jsonSchema,
        },
      },
      ...(env.OPENAI_REASONING_EFFORT ? { reasoning: { effort: env.OPENAI_REASONING_EFFORT } } : {}),
    };

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.OPENAI_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 400);
      throw new Error(`OpenAI request failed (${response.status}): ${detail}`);
    }

    const data = (await response.json()) as Record<string, unknown>;
    const text = extractOutputText(data);
    if (!text) {
      throw new Error("OpenAI returned no output text");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      throw new Error("OpenAI returned invalid JSON");
    }

    const usage = data.usage as { input_tokens?: number; output_tokens?: number } | undefined;
    return {
      parsed: schema.parse(parsedJson),
      model,
      inputTokens: usage?.input_tokens ?? Math.ceil(prompt.user.length / 4),
      outputTokens: usage?.output_tokens ?? Math.ceil(text.length / 4),
    };
  }

  async summary(input: LessonContextInput): Promise<ProviderResult<RawSummary>> {
    const result = await this.call("lesson_summary", summaryArtifactSchema, buildSummaryPrompt(input));
    return {
      items: result.parsed.summary,
      usage: { model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens },
    };
  }

  async cards(input: GenerationInput): Promise<ProviderResult<RawCard[]>> {
    const result = await this.call("lesson_cards", cardsArtifactSchema, buildPrompt(input));
    return {
      items: result.parsed.cards,
      usage: { model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens },
    };
  }

  async questions(input: GenerationInput, mode: "questionnaire" | "game"): Promise<ProviderResult<RawQuestion[]>> {
    const result = await this.call(
      `${mode}_questions`,
      questionsArtifactSchema,
      buildPrompt({ ...input, kind: mode }),
    );
    return {
      items: result.parsed.questions,
      usage: { model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens },
    };
  }

  async topics(input: LessonContextInput): Promise<ProviderResult<RawTopics>> {
    const result = await this.call("lesson_topics", topicsArtifactSchema, buildTopicsPrompt(input));
    return {
      items: result.parsed.topics,
      usage: { model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens },
    };
  }

  async suggestResources(input: ResourceSuggestionInput): Promise<ProviderResult<RawResourceSuggestion[]>> {
    const result = await this.call(
      "lesson_resource_suggestions",
      resourceSuggestionsArtifactSchema,
      buildResourceSuggestionPrompt(input),
    );
    return {
      items: result.parsed.resources,
      usage: { model: result.model, inputTokens: result.inputTokens, outputTokens: result.outputTokens },
    };
  }
}
