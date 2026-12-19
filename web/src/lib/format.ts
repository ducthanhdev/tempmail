const RECENT_STORAGE_KEY = 'min_tempmail_recent';
const MAX_RECENT = 5;

export function formatCountdown(expiresAt: number): string {
  const diff = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
  const mins = Math.floor(diff / 60);
  const secs = diff % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function senderInitial(name: string, address: string): string {
  const source = (name || address || '?').trim();
  return source.charAt(0).toUpperCase();
}

export function loadRecentAddresses(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveRecentAddresses(addresses: string[]): void {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(addresses.slice(0, MAX_RECENT)));
  } catch {
    // ignore storage errors
  }
}

export { MAX_RECENT };
