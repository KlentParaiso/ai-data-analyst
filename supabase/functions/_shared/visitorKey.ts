/** Hex SHA-256 of ip|secret|day: the same visitor maps to a new key each day; raw IPs are never stored. */
export async function visitorKey(ip: string, secret: string, day: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${secret}|${day}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
