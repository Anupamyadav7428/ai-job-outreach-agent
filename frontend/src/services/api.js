const API = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api").replace(/\/$/, "");

function readTokens() {
  try { return JSON.parse(localStorage.getItem("outreach_tokens") || "null"); }
  catch { return null; }
}
function saveTokens(tokens) { localStorage.setItem("outreach_tokens", JSON.stringify(tokens)); }
function clearTokens() { localStorage.removeItem("outreach_tokens"); }

function draftStorageKey(email) {
  return email ? `outreach_last_generated_draft:${email.trim().toLowerCase()}` : null;
}

async function api(path, options = {}, retry = true) {
  const tokens = readTokens();
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && options.body) headers.set("Content-Type", "application/json");
  if (tokens?.access) headers.set("Authorization", `Bearer ${tokens.access}`);
  let response = await fetch(`${API}${path}`, { ...options, headers });
  if (response.status === 401 && retry && tokens?.refresh && !path.includes("/auth/refresh/")) {
    const refreshResponse = await fetch(`${API}/auth/refresh/`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: tokens.refresh })
    });
    if (refreshResponse.ok) {
      const fresh = await refreshResponse.json();
      saveTokens({ access: fresh.access, refresh: fresh.refresh || tokens.refresh });
      return api(path, options, false);
    }
    clearTokens();
    window.dispatchEvent(new Event("outreach:unauthorized"));
  }
  const raw = await response.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { detail: raw }; }
  if (!response.ok) {
    const message = data.detail || Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`).join(" · ") || "Something went wrong.";
    throw new Error(message);
  }
  return data;
}

export { api, readTokens, saveTokens, clearTokens, draftStorageKey };
