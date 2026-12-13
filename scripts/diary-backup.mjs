// No Next.js, Prisma, network or running website required. Use an offline SQLite backup.
import { spawnSync } from 'node:child_process'
import { createPrivateKey } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { decryptContent, encryptContent, decryptTitle, encryptTitle, decryptAnnotation } from '../src/lib/diary-crypto.mjs'

function sql(db, statement, readonly = true) {
  const result = spawnSync('sqlite3', ['-batch', '-bail', '-json', '-init',
    process.platform === 'win32' ? 'NUL' : '/dev/null', ...(readonly ? ['-readonly'] : []), resolve(db)], {
    windowsHide: true, input: statement + '\n', encoding: 'utf8', maxBuffer: 256 * 1024 * 1024
  })
  if (result.status !== 0) throw new Error('SQLite 操作失败，请检查 sqlite3、数据库路径和可用空间。')
  return result.stdout.trim()
}

const quote = value => "'" + value.replaceAll("'", "''") + "'"
const read = db => JSON.parse(sql(db, 'SELECT * FROM diaries ORDER BY id;') || '[]')

function readAnnotations(db, privateKey, verifyServer = false) {
  const notes = new Map()
  if (!sql(db, "SELECT name FROM sqlite_master WHERE type='table' AND name='diary_annotations';")) return notes
  const rows = JSON.parse(sql(db, `SELECT a.*, d.userId FROM diary_annotations a
    LEFT JOIN diaries d ON a.diaryId = d.id ORDER BY a.createdAt, a.id;`) || '[]')
  for (const { userId, diaryId, id, content, createdAt, updatedAt } of rows) {
    const text = decryptAnnotation(userId, diaryId, id, content, privateKey)
    if (verifyServer && text !== decryptAnnotation(userId, diaryId, id, content)) throw new Error('批注恢复验证失败')
    const entries = notes.get(diaryId) ?? []
    entries.push({ id, createdAt, updatedAt, content: text })
    notes.set(diaryId, entries)
  }
  return notes
}

function recover(source, keyFile, output) {
  const privateKey = createPrivateKey(readFileSync(keyFile))
  const notes = readAnnotations(source, privateKey)
  const rows = read(source).map(row => ({
    ...row, title: decryptTitle(row.userId, row.id, row.title, privateKey),
    annotations: notes.get(row.id) ?? [],
    content: decryptContent(row.userId, row.id, row.content, privateKey)
  }))
  writeFileSync(output, JSON.stringify(rows, null, 2), { flag: 'wx', mode: 0o600 })
  console.log('已离线导出 ' + rows.length + ' 篇明文日记，请妥善保管。')
}

function encryptCopy(source, directory, keyFile) {
  const privateKey = createPrivateKey(readFileSync(keyFile))
  const local = readFileSync('.env.local', 'utf8')
  for (const name of ['DIARY_ENCRYPTION_KEY', 'DIARY_RECOVERY_PUBLIC_KEY']) {
    const value = local.match(new RegExp('^' + name + '=(.+)$', 'm'))?.[1].trim()
    if (!value) throw new Error('缺少本地正文密钥')
    process.env[name] = value
  }
  // Reserve a new directory; never open the input for writing.
  mkdirSync(directory, { mode: 0o700 })
  const tmp = join(directory, 'staging.db')
  try {
    sql(source, 'VACUUM INTO ' + quote(resolve(tmp).replaceAll('\\', '/')) + ';')
    const before = read(tmp)
    const updates = []
    for (const row of before) {
      const fields = []
      if (!row.title.startsWith('mydiary:enc:')) fields.push('title=' + quote(encryptTitle(row.userId, row.id, row.title)))
      if (!row.content.startsWith('mydiary:enc:')) fields.push('content=' + quote(encryptContent(row.userId, row.id, row.content)))
      if (fields.length) updates.push('UPDATE diaries SET ' + fields.join(',') + ' WHERE id=' + quote(row.id) + ';')
    }
    sql(tmp, ['PRAGMA journal_mode=DELETE;', 'PRAGMA secure_delete=ON;', 'BEGIN IMMEDIATE;',
      ...updates, 'COMMIT;', 'VACUUM;'].join('\n'), false)
    const after = read(tmp)
    if (before.length !== after.length || JSON.parse(sql(tmp, 'PRAGMA integrity_check;'))[0].integrity_check !== 'ok') {
      throw new Error('数据库完整性检查失败')
    }
    for (const [index, row] of after.entries()) {
      const original = before[index]
      const expected = decryptContent(original.userId, original.id, original.content)
      const title = decryptTitle(original.userId, original.id, original.title)
      if (original.id !== row.id || !row.content.startsWith('mydiary:enc:v1:') ||
        !row.title.startsWith('mydiary:enc:title:v1:') ||
        title !== decryptTitle(row.userId, row.id, row.title) ||
        title !== decryptTitle(row.userId, row.id, row.title, privateKey) ||
        expected !== decryptContent(row.userId, row.id, row.content) ||
        expected !== decryptContent(row.userId, row.id, row.content, privateKey)) {
        throw new Error('恢复验证失败')
      }
    }
    readAnnotations(tmp, privateKey, true)
    renameSync(tmp, join(directory, 'encrypted.db'))
    console.log('已加密 ' + updates.length + ' 篇，双密钥校验通过 ' + after.length + ' 篇。源库未修改。')
  } catch (error) {
    try { unlinkSync(tmp) } catch {}
    throw error
  }
}

try {
  const [action, source, keyFile, output] = process.argv.slice(2)
  if (!source || !keyFile || !output || !['encrypt-copy', 'recover'].includes(action)) {
    throw new Error('参数应为 encrypt-copy 源库 恢复私钥 新目录，或 recover 备份库 恢复私钥 新JSON文件')
  }
  if (action === 'recover') recover(source, keyFile, output)
  else encryptCopy(source, output, keyFile)
} catch (error) {
  console.error('操作失败。请核对密钥、数据库、输出位置和 sqlite3 版本。', error.message)
  process.exitCode = 1
}
