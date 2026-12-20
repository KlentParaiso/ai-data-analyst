const KEY = 'ai-data-analyst:gemini-key';

export function getUserKey(): string | null {
  return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
}

export function setUserKey(key: string, remember: boolean): void {
  clearUserKey();
  const k = key.trim();
  if (!k) return;
  (remember ? localStorage : sessionStorage).setItem(KEY, k);
}

export function clearUserKey(): void {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}
