const base = (import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export async function apiRequest(path, { key, method = "GET", body, signal } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal || AbortSignal.timeout(40000)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message || "The API could not be reached. Check your backend URL and service status.");
  return data;
}
