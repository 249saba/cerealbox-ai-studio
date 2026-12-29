const base = (import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export async function apiRequest(path, { key, method = "GET", body, signal, timeout = 40000 } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: signal || AbortSignal.timeout(timeout)
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw Object.assign(new Error(data?.message || "The API could not be reached. Check your backend URL and service status."), { status: response.status });
  return data;
}

// Images need the access key, so they're fetched as blobs and shown through object URLs.
export async function fetchImageUrl(assetId, key) {
  const response = await fetch(`${base}/assets/${assetId}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(40000) });
  if (!response.ok) throw new Error("The saved image couldn't be loaded.");
  return URL.createObjectURL(await response.blob());
}
