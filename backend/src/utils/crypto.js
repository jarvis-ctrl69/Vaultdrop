import crypto from 'node:crypto';

/**
 * Derive a 32-byte key buffer from either a 64-char hex key or an arbitrary passphrase.
 */
function normalizeKey(rawKey) {
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }
  return crypto.createHash('sha256').update(rawKey).digest();
}

/**
 * Encrypt plaintext secret using AES-256-GCM.
 */
export function encryptSecret(plaintext, rawKey) {
  const key = normalizeKey(rawKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

/**
 * Decrypt AES-256-GCM encrypted payload.
 */
export function decryptSecret(payload, rawKey) {
  const key = normalizeKey(rawKey);
  const iv = Buffer.from(payload.iv, 'base64');
  const authTag = Buffer.from(payload.authTag, 'base64');
  const ciphertext = Buffer.from(payload.ciphertext, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/**
 * Hash a 4-digit PIN with a per-drop salt using scrypt.
 */
export function hashPin(pin, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return { salt, hash: derived };
}

/**
 * Verify a candidate PIN against the stored scrypt hash in constant time.
 */
export function verifyPin(pin, salt, expectedHash) {
  const candidate = crypto.scryptSync(String(pin), salt, 32);
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidate, expected);
}

/**
 * Generate a URL-safe random drop identifier.
 */
export function generateDropId() {
  return crypto.randomBytes(6).toString('base64url');
}
