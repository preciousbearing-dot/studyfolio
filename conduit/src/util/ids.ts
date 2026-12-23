export function newId(prefix: string): string {
  // Web Crypto exists in Node, browsers and phone WebViews alike.
  return `${prefix}${globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
}
