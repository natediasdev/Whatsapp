import {
  GoogleGenAI,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

const MAX_GENERATION_ATTEMPTS = 2;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

export function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({ apiKey });
}

function isRetryableGenerationError(error: unknown): boolean {
  const status = (error as { status?: unknown }).status;
  return (
    typeof status === "number" && [429, 500, 502, 503, 504].includes(status)
  );
}

/**
 * Retry curto para indisponibilidade/limite do Gemini, comum em picos do
 * plano gratuito.
 */
export async function generateWithRetry(
  ai: GoogleGenAI,
  params: GenerateContentParameters
): Promise<GenerateContentResponse> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_GENERATION_ATTEMPTS; attempt += 1) {
    try {
      return await ai.models.generateContent(params);
    } catch (error) {
      lastError = error;

      if (
        attempt === MAX_GENERATION_ATTEMPTS ||
        !isRetryableGenerationError(error)
      ) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }

  throw lastError;
}
