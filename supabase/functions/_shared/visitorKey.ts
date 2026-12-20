/** Hex SHA-256 of ip|secret|day: the same visitor maps to a new key each day; raw IPs are never stored. */
export async function visitorKey(ip: string, secret: string, day: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${secret}|${day}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The visitor's IP. The client can write X-Forwarded-For itself; Cloudflare, in front of Supabase, sets cf-connecting-ip.
 *  Checked live 2026-12-20: a forged cf-connecting-ip is blocked by Cloudflare (error 1000), forged x-real-ip / XFF are ignored. */
export function clientIp(req: Request): string {
  return req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip') ?? (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
}
