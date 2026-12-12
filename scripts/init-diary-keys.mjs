import { generateKeyPairSync, randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const env = '.env.local'
const folder = '.diary-recovery'
if ([env, '.env'].some(file => existsSync(file) && /^[ \t]*DIARY_(ENCRYPTION_KEY|RECOVERY_PUBLIC_KEY)[ \t]*=[ \t]*\S/m.test(readFileSync(file, 'utf8'))) ||
  process.env.DIARY_ENCRYPTION_KEY || process.env.DIARY_RECOVERY_PUBLIC_KEY || existsSync(folder)) {
  throw new Error('已有密钥配置或恢复目录，拒绝覆盖。')
}
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 3072,
  privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
  publicKeyEncoding: { format: 'der', type: 'spki' }
})
mkdirSync(folder, { mode: 0o700 })
writeFileSync(folder + '/owner.pem', privateKey, { flag: 'wx', mode: 0o600 })
appendFileSync(env, '\nDIARY_ENCRYPTION_KEY=' + randomBytes(32).toString('hex') +
  '\nDIARY_RECOVERY_PUBLIC_KEY=' + publicKey.toString('base64') + '\n', { mode: 0o600 })
console.log('已生成正文加密配置。请单独离线保管 .diary-recovery/owner.pem，切勿上传至服务器。')
