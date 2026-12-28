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
  return cleanModel(process.env.GEMINI_MODEL);
}

const cleanModel = value => String(value || "").trim().replace(/^models\//, "");
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const TOTAL_BUDGET_MS = 34000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function geminiModels() {
  const primary = geminiModel();
  const fallback = cleanModel(process.env.GEMINI_FALLBACK_MODEL ?? "gemini-3.5-flash-lite");
  return fallback && fallback !== primary ? [primary, fallback] : [primary];
}

async function callGemini({ model, kind, instruction, brief, timeoutMs }) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": String(process.env.GEMINI_API_KEY || "").trim() },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instruction }] },
      contents: [{ role: "user", parts: [{ text: JSON.stringify(brief) }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: schemas[kind] }
    })
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw Object.assign(new Error(`Gemini HTTP ${response.status} (${model}): ${detail?.error?.status || ""} ${String(detail?.error?.message || "").slice(0, 200)}`), { status: response.status, model, reason: detail?.error?.status || "", providerMessage: String(detail?.error?.message || "") });
  }
  const data = await response.json();
  const raw = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text).join("") || "";
  if (!raw) {
    const why = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || "unknown";
    throw Object.assign(new Error(`Gemini returned no text from ${model} (finishReason ${why})`), { model, empty: why });
  }
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw Object.assign(new Error(`Gemini returned text from ${model} that is not valid JSON`), { model, badFormat: true });
  }
}

// Retries busy or rate-limited responses with backoff, then tries the backup model.
export async function requestGemini({ kind, instruction, brief }) {
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError;
  let busyError;
  const failures = [];
  for (const model of geminiModels()) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 3000) throw busyError || lastError || Object.assign(new Error("Gemini request budget ran out"), { status: 504, timedOut: true });
      try {
        const output = await callGemini({ model, kind, instruction, brief, timeoutMs: Math.min(model === geminiModel() ? 10000 : 20000, remaining) });
        if (model !== geminiModel() || attempt > 1) console.log(`Gemini ${kind} succeeded with ${model} on attempt ${attempt}`);
        return output;
      } catch (error) {
        lastError = error.name === "TimeoutError" ? Object.assign(new Error(`Gemini request to ${model} timed out`), { status: 504, model, timedOut: true }) : error;
        const retryable = RETRYABLE.has(lastError.status);
        failures.push({ model, status: lastError.status });
        if ([429, 503, 504].includes(lastError.status) && !busyError) busyError = lastError;
        console.warn(`Gemini ${kind} attempt ${attempt} with ${model} failed:`, lastError.message);
        if (!retryable) break;
        if (attempt === 1) await sleep(Math.min(1500, Math.max(0, deadline - Date.now() - 3000)));
      }
    }
  }
  // If the main model was only busy, report that rather than a backup model's own error.
  throw Object.assign(busyError || lastError, { models: [...new Set(failures.map(item => item.model))], missing: [...new Set(failures.filter(item => item.status === 404).map(item => item.model))] });
}
