/**
 * Client-side credential encryption using WebCrypto AES-GCM.
 * Key is derived from a user-provided passphrase with PBKDF2.
 * The encrypted blob (salt + iv + ciphertext) is stored in localStorage.
 *
 * Credentials never leave the browser in plaintext.
 */

export interface Credentials { username: string; password: string }

const STORAGE_SALT_KEY = 'wearable_key_salt';

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 200_000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function getOrCreateSalt(): Uint8Array {
  const stored = localStorage.getItem(STORAGE_SALT_KEY);
  if (stored) return Uint8Array.from(atob(stored), (c) => c.charCodeAt(0));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(STORAGE_SALT_KEY, btoa(String.fromCharCode(...salt)));
  return salt;
}

/**
 * Encrypt credentials with passphrase-derived key.
 * Returns a base64 string: salt(16) + iv(12) + ciphertext.
 * If passphrase is empty, a device-unique random salt is used
 * (lower security — session-only mode is preferred for sensitive accounts).
 */
export async function encryptCredentials(creds: Credentials, passphrase = ''): Promise<string> {
  const salt = getOrCreateSalt();
  const key = await deriveKey(passphrase || 'local-only-key', salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(creds));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  const result = new Uint8Array(salt.length + iv.length + cipher.byteLength);
  result.set(salt, 0);
  result.set(iv, salt.length);
  result.set(new Uint8Array(cipher), salt.length + iv.length);
  return btoa(String.fromCharCode(...result));
}

export async function decryptCredentials(blob: string, passphrase = ''): Promise<Credentials> {
  const buf = Uint8Array.from(atob(blob), (c) => c.charCodeAt(0));
  const salt = buf.slice(0, 16);
  const iv = buf.slice(16, 28);
  const cipher = buf.slice(28);
  const key = await deriveKey(passphrase || 'local-only-key', salt);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}
