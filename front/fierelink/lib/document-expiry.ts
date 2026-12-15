// A document is flagged two months before it expires, the time to ask for a new one.
const WARNING_DAYS = 60;

export function expiringSoon(expiresAt: string | null | undefined, now = Date.now()): boolean {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() - now < WARNING_DAYS * 24 * 3600 * 1000;
}

export function expired(expiresAt: string | null | undefined, now = Date.now()): boolean {
  return Boolean(expiresAt) && new Date(expiresAt as string).getTime() < now;
}
