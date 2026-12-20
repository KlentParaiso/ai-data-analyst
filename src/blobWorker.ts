// A worker loaded from our own URL gets no security policy on static hosting; one started
// from a blob: URL inherits the page's policy, so its network access is limited too.
export function blobWorker(scriptUrl: string, type: 'classic' | 'module'): Worker {
  const abs = new URL(scriptUrl, location.href).href;
  const code = type === 'module' ? `import ${JSON.stringify(abs)};` : `importScripts(${JSON.stringify(abs)});`;
  return new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type });
}
