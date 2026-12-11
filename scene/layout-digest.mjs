export async function layoutDigest(text) {
 const bytes = new TextEncoder().encode(text);
 if (globalThis.crypto?.subtle) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
 }
 await import('./lib/js-sha256/sha256.js');
 return globalThis.sha256(bytes);
}
