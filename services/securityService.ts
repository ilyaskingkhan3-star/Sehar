/**
 * Local App Lock & Passcode Hashing Service
 * Uses Web Crypto SHA-256 with a per-install salt so passcodes are never stored in plaintext.
 */

const SALT_KEY = 'urfi_lock_salt';
const HASH_KEY = 'urfi_lock_hash';
const ENABLED_KEY = 'urfi_lock_enabled';

function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPasscode(passcode: string, salt: string): Promise<string> {
  const input = `${salt}::urfi-lock::${passcode}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic digest only if WebCrypto subtle is unavailable in non-secure contexts
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function hasPasscodeConfigured(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(HASH_KEY) && localStorage.getItem(SALT_KEY));
  } catch {
    return false;
  }
}

export function isAppLockEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(ENABLED_KEY) === 'true' && hasPasscodeConfigured();
  } catch {
    return false;
  }
}

export function setAppLockEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ENABLED_KEY, String(enabled));
  } catch {}
}

export async function savePasscode(passcode: string): Promise<void> {
  const clean = passcode.trim();
  if (clean.length < 4) {
    throw new Error('Password kam az kam 4 characters ya digits ka hona chahiye.');
  }
  const salt = randomHex(16);
  const digest = await hashPasscode(clean, salt);
  localStorage.setItem(SALT_KEY, salt);
  localStorage.setItem(HASH_KEY, digest);
}

export async function verifyPasscode(candidate: string): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  try {
    const salt = localStorage.getItem(SALT_KEY);
    const storedHash = localStorage.getItem(HASH_KEY);
    if (!salt || !storedHash) return false;
    const candidateHash = await hashPasscode(candidate.trim(), salt);
    return candidateHash === storedHash;
  } catch {
    return false;
  }
}

export function clearAppLockData(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SALT_KEY);
    localStorage.removeItem(HASH_KEY);
    localStorage.removeItem(ENABLED_KEY);
  } catch {}
}
