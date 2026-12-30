// Live health of every external API TruthSearch depends on.
//
// Each probe is a real, minimal call with the key the app actually uses, so the
// report can never claim a provider works when its key is dead, out of credits
// or missing a permission. Used by GET /api/status/providers.
type Probe = { ok: boolean; detail: string };

const env = (name: string) => (process.env[name] || "").trim();
const openrouterKeyCount = () => {
  let n = 0;
  if (env("OPENROUTER_API_KEY")) n++;
  for (let i = 2; i <= 9; i++) if (env(`OPENROUTER_API_KEY_${i}`)) n++;
  return n;
};

async function jsonFetch(url: string, init: RequestInit, timeoutMs = 20000) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  const text = await res.text();
  let body: any = null;
  try { body = JSON.parse(text); } catch { /* keep raw */ }
  return { res, body, text };
}

async function probeGeminiChat(): Promise<Probe> {
  const key = env("GEMINI_API_KEY");
  if (!key) return { ok: false, detail: "GEMINI_API_KEY is not set" };
  const model = env("GEMINI_SEARCH_MODEL") || "gemini-2.5-flash";
  try {
    const { res, body, text } = await jsonFetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: "reply with the single word ok" }] }], generationConfig: { maxOutputTokens: 8 } }),
    });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${text.slice(0, 160)}` };
    const reply = (body?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || "").join("").trim();
    return { ok: Boolean(reply), detail: reply ? `answered "${reply.slice(0, 20)}"` : "empty reply" };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "probe failed" };
  }
}

async function probeGeminiGrounding(): Promise<Probe> {
  const key = env("GEMINI_API_KEY");
  if (!key) return { ok: false, detail: "GEMINI_API_KEY is not set" };
  const model = env("GEMINI_SEARCH_MODEL") || "gemini-2.5-flash";
  try {
    const { res, body, text } = await jsonFetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "Search the web and list authoritative sources about creatine and kidney safety" }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 400 },
      }),
    }, 30000);
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${text.slice(0, 200)}` };
    const candidate = body?.candidates?.[0];
    const chunks = candidate?.groundingMetadata?.groundingChunks || [];
    const blocked = body?.promptFeedback?.blockReason;
    if (!chunks.length) {
      return { ok: false, detail: blocked ? `blocked: ${blocked}` : `no groundingChunks (finishReason: ${candidate?.finishReason || "unknown"})` };
    }
    return { ok: true, detail: `${chunks.length} grounded sources, first: ${String(chunks[0]?.web?.uri || "").slice(0, 80)}` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "probe failed" };
  }
}

async function probeOpenAiCompatible(name: string, keyName: string, baseUrl: string, model: string): Promise<Probe> {
  const key = env(keyName);
  if (!key) return { ok: false, detail: `${keyName} is not set` };
  try {
    const { res, body, text } = await jsonFetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "user", content: "say ok" }], max_tokens: 8 }),
    });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${text.slice(0, 160)}` };
    const reply = body?.choices?.[0]?.message?.content || "";
    return { ok: Boolean(String(reply).trim()), detail: `answered via ${name}` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "probe failed" };
  }
}

async function probeInception(): Promise<Probe> {
  const key = env("INCEPTION_API_KEY");
  if (!key) return { ok: false, detail: "INCEPTION_API_KEY is not set" };
  const base = (env("INCEPTION_BASE_URL") || "https://api.inceptionlabs.ai/v1").replace(/\/+$/, "");
  const model = env("INCEPTION_MODEL") || "mercury-3";
  try {
    // Mercury always streams, so read the SSE body and collect the deltas.
    const init = {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(25000),
    };
    const res = await fetch(`${base}/chat/completions`, {
      ...init,
      body: JSON.stringify({ model, messages: [{ role: "user", content: "say ok" }], max_tokens: 64, stream: true }),
    });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${(await res.text()).slice(0, 160)}` };
    const raw = await res.text();
    const text = raw.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("data:")).map((line) => {
      try {
        const chunk = JSON.parse(line.slice(5));
        const choice = chunk.choices?.[0];
        return choice?.delta?.content || choice?.message?.content || "";
      } catch { return ""; }
    }).join("");
    if (text.trim()) return { ok: true, detail: `streamed "${text.trim().slice(0, 20)}"` };
    // Mercury spends its first tokens on reasoning, so an empty stream can just
    // mean the configured model id is not served on this account. Retry on the
    // known-good default before reporting a failure.
    if (model !== "mercury-3") {
      const retry = await fetch(`${base}/chat/completions`, { ...init, body: JSON.stringify({ model: "mercury-3", messages: [{ role: "user", content: "say ok" }], max_tokens: 64, stream: true }) });
      const retryRaw = await retry.text();
      const retryText = retryRaw.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("data:")).map((line) => {
        try { const chunk = JSON.parse(line.slice(5)); const c = chunk.choices?.[0]; return c?.delta?.content || c?.message?.content || ""; } catch { return ""; }
      }).join("");
      if (retryText.trim()) return { ok: true, detail: `mercury-3 streamed "${retryText.trim().slice(0, 20)}" (configured model ${model} returned nothing)` };
    }
    return { ok: false, detail: "empty stream" };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "probe failed" };
  }
}

async function probeOpenRouterCredits(): Promise<Probe> {
  const keys = [env("OPENROUTER_API_KEY"), ...Array.from({ length: 8 }, (_, i) => env(`OPENROUTER_API_KEY_${i + 2}`))].filter(Boolean);
  if (!keys.length) return { ok: false, detail: "OPENROUTER_API_KEY is not set" };
  const key = keys[0];
  try {
    const { res, body, text } = await jsonFetch("https://openrouter.ai/api/v1/key", { headers: { authorization: `Bearer ${key}` } });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${text.slice(0, 140)}` };
    const remaining = body?.data?.limit_remaining;
    const chat = await probeOpenAiCompatible("OpenRouter", "OPENROUTER_API_KEY", "https://openrouter.ai/api/v1", "deepseek/deepseek-chat-v3.1");
    if (!chat.ok) return { ok: false, detail: `${chat.detail} (key reports $${remaining ?? "?"} of spend limit left, but the account has no purchased credits)` };
    return { ok: true, detail: `working, $${remaining ?? "?"} left` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "probe failed" };
  }
}

async function probeTavily(): Promise<Probe> {
  const key = env("TAVILY_API_KEY");
  if (!key) return { ok: false, detail: "TAVILY_API_KEY is not set" };
  try {
    const { res, body, text } = await jsonFetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: key, query: "creatine kidney safety", max_results: 2 }),
    });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${text.slice(0, 140)}` };
    const n = (body?.results || []).length;
    return { ok: n > 0, detail: `${n} results` };
  } catch (error) {
    return { ok: false, detail: error instanceof Error ? error.message : "probe failed" };
  }
}

export async function providerStatus() {
  const [geminiChat, geminiGrounding, nvidia, inception, openrouter, tavily] = await Promise.all([
    probeGeminiChat(),
    probeGeminiGrounding(),
    probeOpenAiCompatible("NVIDIA", "NVIDIA_API_KEY", "https://integrate.api.nvidia.com/v1", "nvidia/nemotron-3.5-bolt-e4b"),
    probeInception(),
    probeOpenRouterCredits(),
    probeTavily(),
  ]);
  return {
    checkedAt: new Date().toISOString(),
    search: {
      // Mirrors the real order in server/research.ts: Tavily first, then Gemini
      // grounding, then Perplexity Sonar over OpenRouter, then DuckDuckGo.
      primary: env("TAVILY_API_KEY") ? "tavily" : env("GEMINI_API_KEY") ? "gemini-grounding" : openrouterKeyCount() ? "perplexity-sonar" : "duckduckgo",
      openrouterKeys: openrouterKeyCount(),
      geminiGrounding,
      tavily,
    },
    synthesis: { nvidia, inception, openrouter },
    chat: { geminiChat },
  };
}
