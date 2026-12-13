import {
  createCipheriv, createDecipheriv, createPublicKey, privateDecrypt, publicEncrypt, randomBytes
} from 'node:crypto'

const bodyPrefix = 'mydiary:enc:v1:'
const titlePrefix = 'mydiary:enc:title:v1:'
const annotationPrefix = 'mydiary:enc:annotation:v1:'
const encode = bytes => bytes.toString('base64url')
function decode(value) {
  const bytes = Buffer.from(value, 'base64url')
  if (!bytes.length || encode(bytes) !== value) throw new Error('Invalid diary encoding')
  return bytes
}

function serverKey() {
  const key = process.env.DIARY_ENCRYPTION_KEY ?? ''
  if (!/^[a-f0-9]{64}$/i.test(key)) throw new Error('Missing diary encryption key')
  return Buffer.from(key, 'hex')
}

function seal(key, aad, value) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(aad)
  const data = Buffer.concat([cipher.update(value), cipher.final()])
  return encode(Buffer.concat([iv, cipher.getAuthTag(), data]))
}

function open(key, aad, encoded) {
  const bytes = decode(encoded)
  if (bytes.length < 28) throw new Error('Truncated diary')
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
  cipher.setAAD(aad)
  cipher.setAuthTag(bytes.subarray(12, 28))
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()])
}

const context = (prefix, userId, id) => Buffer.from(JSON.stringify([prefix, userId, id]))

// Both key wraps are authenticated with the field. Only the owner needs the private key.
function encryptField(prefix, userId, id, text) {
  const key = randomBytes(32)
  const aad = context(prefix, userId, id)
  const publicKey = createPublicKey({
    key: Buffer.from(process.env.DIARY_RECOVERY_PUBLIC_KEY ?? '', 'base64'), type: 'spki', format: 'der'
  })
  if (publicKey.asymmetricKeyType !== 'rsa' || publicKey.asymmetricKeyDetails.modulusLength < 3072) {
    throw new Error('Invalid recovery key')
  }
  const recovery = encode(publicEncrypt({ key: publicKey, oaepHash: 'sha256', oaepLabel: aad }, key))
  const wrapped = seal(serverKey(), aad, key)
  const header = wrapped + '.' + recovery
  return prefix + header + '.' + seal(key, Buffer.concat([aad, Buffer.from(header)]), Buffer.from(text))
}

function decryptField(prefix, userId, id, text, privateKey) {
  if (!text.startsWith('mydiary:enc:')) return text
  if (!text.startsWith(prefix)) throw new Error('Unsupported diary version')
  const fields = text.slice(prefix.length).split('.')
  if (fields.length !== 3) throw new Error('Invalid diary envelope')
  const [wrapped, recovery, body] = fields
  const aad = context(prefix, userId, id)
  const key = privateKey
    ? privateDecrypt({ key: privateKey, oaepHash: 'sha256', oaepLabel: aad }, decode(recovery))
    : open(serverKey(), aad, wrapped)
  return open(key, Buffer.concat([aad, Buffer.from(wrapped + '.' + recovery)]), body).toString('utf8')
}

export const encryptContent = (userId, id, text) => encryptField(bodyPrefix, userId, id, text)
export const decryptContent = (userId, id, text, privateKey) => decryptField(bodyPrefix, userId, id, text, privateKey)
export const encryptTitle = (userId, id, text) => encryptField(titlePrefix, userId, id, text)
export const decryptTitle = (userId, id, text, privateKey) => decryptField(titlePrefix, userId, id, text, privateKey)

// 批注没有历史明文格式，拒绝明文和从其他日记移入的密文。
export const encryptAnnotation = (userId, diaryId, id, text) =>
  encryptField(annotationPrefix, userId, [diaryId, id], text)
export function decryptAnnotation(userId, diaryId, id, text, privateKey) {
  if (!text.startsWith(annotationPrefix)) throw new Error('Invalid annotation')
  return decryptField(annotationPrefix, userId, [diaryId, id], text, privateKey)
}
