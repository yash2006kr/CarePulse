import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'

const BCRYPT_ROUNDS = 10

export async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), BCRYPT_ROUNDS)
}

export async function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash) return false
  const hashStr = String(storedHash)

  if (hashStr.startsWith('$2a$') || hashStr.startsWith('$2b$') || hashStr.startsWith('$2y$')) {
    return bcrypt.compare(String(plainPassword), hashStr)
  }

  // Backward support for legacy scrypt hashes
  if (hashStr.startsWith('scrypt$')) {
    const parts = hashStr.split('$')
    if (parts.length !== 3) return false
    const [, salt, keyHex] = parts
    const expectedBuf = Buffer.from(keyHex, 'hex')
    const actualBuf = crypto.scryptSync(String(plainPassword), salt, 64)
    if (expectedBuf.length !== actualBuf.length) return false
    return crypto.timingSafeEqual(expectedBuf, actualBuf)
  }

  return false
}
