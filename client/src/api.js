const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const baseMessage = payload?.error?.message || `Request failed (${res.status})`;
    const firstDetail = payload?.error?.details?.[0]?.message;
    throw new Error(firstDetail ? `${baseMessage}: ${firstDetail}` : baseMessage);
  }

  return payload;
}
