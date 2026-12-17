import { providerFetch } from "./http.server";
import type { AnalysisProvider } from "./providers";

export const GROQ_MODEL = "openai/gpt-oss-120b";
export const GROQ_VISION_MODEL = "qwen/qwen3.8-27b";

export async function pingGroq(): Promise<void> {
  await providerFetch("groq", "/openai/v1/models", { method: "GET" });
}

export const groq: AnalysisProvider = {
  async completeJson(system, user) {
    const data = (await providerFetch(
      "groq",
      "/openai/v1/chat/completions",
      {
        method: "POST",
        body: {
          model: GROQ_MODEL,
          temperature: 0.2,
          reasoning_effort: "low",
          max_completion_tokens: 2500,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        },
      },
      45_000,
    )) as { choices?: { message?: { content?: string | null } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("Groq returned an empty answer.");
    return JSON.parse(content) as unknown;
  },
  async analyseImage(image, prompt) {
    const data = (await providerFetch(
      "groq",
      "/openai/v1/chat/completions",
      {
        method: "POST",
        body: {
          model: GROQ_VISION_MODEL,
          temperature: 0.2,
          max_completion_tokens: 1800,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: image, detail: "high" } },
              ],
            },
          ],
        },
      },
      60_000,
    )) as { choices?: { message?: { content?: string | null } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("Groq vision returned an empty answer.");
    return JSON.parse(content) as unknown;
  },
};
