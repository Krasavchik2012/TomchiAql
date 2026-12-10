const CLIENT_ID_KEY = 'tomchiaql_client_id';
const CLIENT_SECRET_KEY = 'tomchiaql_client_secret';

export function getClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `u_${crypto.randomUUID().replace(/-/g, '')}`
        : `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_ID_KEY, generated);
    return generated;
  } catch {
    return `u_session_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getClientSecret(): string {
  try {
    const existing = localStorage.getItem(CLIENT_SECRET_KEY);
    if (existing && existing.length >= 16) {
      return existing;
    }
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const secret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(CLIENT_SECRET_KEY, secret);
    return secret;
  } catch {
    return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}
