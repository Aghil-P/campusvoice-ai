const BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export function getToken() {
  return localStorage.getItem("token");
}

export function setToken(token) {
  if (token) localStorage.setItem("token", token);
  else {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
}

/** Store the session returned by /auth/login or /auth/google. */
export function setSession({ token, ...user }) {
  setToken(token);
  saveUser(user);
}

/** Keep the signed-in user's profile (name, role, classes…) for the UI. The backend enforces access. */
export function saveUser({ id, name, email, picture, role, staff_id, department, designation, classes }) {
  const prev = getUser();
  localStorage.setItem("user", JSON.stringify({
    id, name, email, role, staff_id, department, designation, classes, picture: picture ?? prev.picture,
  }));
}

export const isAdmin = (user = getUser()) => user.role === "admin";

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user")) || {};
  } catch {
    return {};
  }
}

async function request(method, path, body) {
  const headers = { Authorization: `Bearer ${getToken()}` };
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  if (res.status === 401 && !path.startsWith("/auth/")) {
    setToken(null);
    window.location.href = "/login";
    return;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = data?.detail;
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail) || res.statusText);
  }
  return data;
}

/** Fetch a file (e.g. a call recording) with the session token: { url, type }, url being an object URL. */
async function fileUrl(path) {
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (res.status === 401) {
    setToken(null);
    window.location.href = "/login";
    return;
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.detail || res.statusText);
  }
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), type: blob.type };
}

export const api = {
  get: (p) => request("GET", p),
  post: (p, b) => request("POST", p, b ?? {}),
  put: (p, b) => request("PUT", p, b),
  del: (p) => request("DELETE", p),
  upload: (p, formData) => request("POST", p, formData),
  fileUrl,
};
