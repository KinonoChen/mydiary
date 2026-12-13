const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

const schema = path.resolve(__dirname, '../prisma/schema.prisma')
const localDb = path.resolve(__dirname, '../prisma/prisma/dev.db')
const sqliteUrl = file => 'file:' + file.replaceAll('\\', '/')

function initDatabase(file) {
  // Prisma 6 on Windows can fail to create a missing SQLite file. Never truncate one.
  fs.mkdirSync(path.dirname(file), { recursive: true })
  try {
    fs.closeSync(fs.openSync(file, 'wx', 0o600))
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  }
  const info = fs.lstatSync(file)
  if (!info.isFile()) throw new Error('数据库路径必须是普通文件。')
  const command = info.size === 0 ? 'deploy' : 'status'
  if (command === 'status') console.log('已有数据库，仅核对迁移状态。历史差异请参阅 docs/database-migrations.md。')
  execFileSync(process.execPath, [
    require.resolve('prisma/build/index.js'), 'migrate', command, '--schema', schema
  ], { env: { ...process.env, DATABASE_URL: sqliteUrl(file) }, stdio: 'inherit' })
}

if (require.main === module) {
  if (!['file:./prisma/dev.db', sqliteUrl(localDb)].includes(process.env.DATABASE_URL)) {
    throw new Error('db:init 仅适用于默认本地开发库，请核对 .env 和终端中的 DATABASE_URL。')
  }
  initDatabase(localDb)
}

module.exports = { initDatabase }
