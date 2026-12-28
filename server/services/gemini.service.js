const text = { type: "STRING" };
const schemas = {
  ideas: {
    type: "OBJECT",
    properties: {
      ideas: {
        type: "ARRAY", minItems: 5, maxItems: 5,
        items: {
          type: "OBJECT",
          properties: { title: text, angle: text, description: text, hook: text, format: text },
          required: ["title", "angle", "description", "hook", "format"]
        }
      }
    },
    required: ["ideas"]
  },
  copy: {
    type: "OBJECT",
    properties: {
      primaryText: text, headline: text, cta: text,
      variations: { type: "ARRAY", minItems: 3, maxItems: 3, items: text }
    },
    required: ["primaryText", "headline", "cta", "variations"]
  }
};

export function geminiModel() {
  return String(process.env.GEMINI_MODEL || "").trim().replace(/^models\//, "");
}

export async function requestGemini({ kind, instruction, brief }) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel())}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": String(process.env.GEMINI_API_KEY || "").trim() },
    signal: AbortSignal.timeout(35000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instruction }] },
      contents: [{ role: "user", parts: [{ text: JSON.stringify(brief) }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: schemas[kind] }
    })
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw Object.assign(new Error(`Gemini HTTP ${response.status}: ${detail?.error?.status || ""} ${String(detail?.error?.message || "").slice(0, 200)}`), { status: response.status });
  }
  const data = await response.json();
  const raw = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text).join("") || "";
  if (!raw) throw new Error(`Gemini returned no text (finishReason ${data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || "unknown"})`);
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw new Error("Gemini returned text that is not valid JSON");
  }
}
