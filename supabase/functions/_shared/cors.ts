export function corsHeaders(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-expose-headers': 'x-free-calls-left, retry-after',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}
