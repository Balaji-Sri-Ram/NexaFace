const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey() {
  const hexKey = process.env.ENCRYPTION_KEY;
  if (!hexKey || hexKey.length !== 64) {
    // Derive a deterministic 32-byte key from fallback secret in dev only
    const fallback = process.env.JWT_SECRET || 'nexaface-dev-fallback-key';
    return crypto.createHash('sha256').update(fallback).digest();
  }
  return Buffer.from(hexKey, 'hex');
}

/**
 * Encrypt an array of 128-D face embedding vectors using AES-256-GCM.
 */
function encryptEmbeddings(embeddingsArray) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const plaintext = JSON.stringify(embeddingsArray);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
  };
}

/**
 * Decrypt AES-256-GCM encrypted face embedding payload back to float[][].
 */
function decryptEmbeddings(encryptedPayload) {
  if (!encryptedPayload || !encryptedPayload.ciphertext || !encryptedPayload.iv || !encryptedPayload.authTag) {
    return [];
  }
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(encryptedPayload.iv, 'hex')
  );
  decipher.setAuthTag(Buffer.from(encryptedPayload.authTag, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedPayload.ciphertext, 'hex')),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString('utf8'));
}

module.exports = {
  encryptEmbeddings,
  decryptEmbeddings,
};
