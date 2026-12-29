const cleanModel = value => String(value || "").trim().replace(/^models\//, "");
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const TEXT_BUDGET_MS = 34000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const apiKey = () => String(process.env.GEMINI_API_KEY || "").trim();
const endpoint = model => `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

export const geminiModel = () => cleanModel(process.env.GEMINI_MODEL);
// Image generation is a paid Gemini feature, so it stays off until GEMINI_IMAGE_MODEL is set.
export const geminiImageModel = () => cleanModel(process.env.GEMINI_IMAGE_MODEL);

function textModels() {
  const primary = geminiModel();
  const fallback = cleanModel(process.env.GEMINI_FALLBACK_MODEL ?? "gemini-3.5-flash-lite");
  return fallback && fallback !== primary ? [primary, fallback] : [primary];
}

async function post(model, body, timeoutMs) {
  const response = await fetch(endpoint(model), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey() },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw Object.assign(new Error(`Gemini HTTP ${response.status} (${model}): ${detail?.error?.status || ""} ${String(detail?.error?.message || "").slice(0, 200)}`), {
      status: response.status, model, reason: detail?.error?.status || "", providerMessage: String(detail?.error?.message || "")
    });
  }
  return response.json();
}

function emptyReply(data, model) {
  const why = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || "unknown";
  return Object.assign(new Error(`Gemini returned no usable output from ${model} (finishReason ${why})`), { model, empty: why });
}

async function callText({ model, schema, instruction, input, timeoutMs }) {
  const data = await post(model, {
    systemInstruction: { parts: [{ text: instruction }] },
    contents: [{ role: "user", parts: [{ text: JSON.stringify(input) }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: schema }
  }, timeoutMs);
  const raw = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || "").join("") || "";
  if (!raw) throw emptyReply(data, model);
  try {
    return JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw Object.assign(new Error(`Gemini returned text from ${model} that is not valid JSON`), { model, badFormat: true });
  }
}

// Retries busy or rate-limited calls once, then tries the backup model, within one time budget.
export async function requestGemini({ schema, instruction, input }) {
  const deadline = Date.now() + TEXT_BUDGET_MS;
  const failures = [];
  let lastError;
  let busyError;
  for (const model of textModels()) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 3000) break;
      try {
        const output = await callText({ model, schema, instruction, input, timeoutMs: Math.min(model === geminiModel() ? 10000 : 20000, remaining) });
        if (model !== geminiModel() || attempt > 1) console.log(`Gemini succeeded with ${model} on attempt ${attempt}`);
        return output;
      } catch (error) {
        lastError = error.name === "TimeoutError" ? Object.assign(new Error(`Gemini request to ${model} timed out`), { status: 504, model, timedOut: true }) : error;
        failures.push({ model, status: lastError.status });
        if ([429, 503, 504].includes(lastError.status) && !busyError) busyError = lastError;
        console.warn(`Gemini attempt ${attempt} with ${model} failed:`, lastError.message);
        if (!RETRYABLE.has(lastError.status)) break;
        if (attempt === 1) await sleep(Math.min(1500, Math.max(0, deadline - Date.now() - 3000)));
      }
    }
  }
  const error = busyError || lastError || Object.assign(new Error("Gemini request budget ran out"), { status: 504, timedOut: true });
  throw Object.assign(error, {
    models: [...new Set(failures.map(item => item.model))],
    missing: [...new Set(failures.filter(item => item.status === 404).map(item => item.model))]
  });
}

export async function generateImage({ prompt, aspectRatio = "1:1" }) {
  const model = geminiImageModel();
  if (!model) throw Object.assign(new Error("AI images are turned off"), { imagesOff: true });
  let data;
  try {
    data = await post(model, {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio } }
    }, 60000);
  } catch (error) {
    if (error.name === "TimeoutError") throw Object.assign(new Error(`Gemini image request to ${model} timed out`), { status: 504, model, timedOut: true });
    throw error;
  }
  const part = data.candidates?.[0]?.content?.parts?.find(item => item.inlineData?.data);
  if (!part) throw emptyReply(data, model);
  return { model, mimeType: part.inlineData.mimeType || "image/png", data: Buffer.from(part.inlineData.data, "base64") };
}
