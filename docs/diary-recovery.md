# 日记标题、正文加密与恢复

## 先备份密钥

- 网站读写使用 `.env.local` 中的 `DIARY_ENCRYPTION_KEY`（32 字节十六进制）和 `DIARY_RECOVERY_PUBLIC_KEY`（RSA 公钥）。迁移服务器时安全配置相同的值。不要重新生成，也不要提交环境文件。
- 将 `.diary-recovery/owner.pem` 复制到独立的加密存储中，验证备份可用后离线保存。网站正常运行不需要这把私钥。不要放在数据库备份旁、上传到服务器或发送给他人。第一次在空白项目运行 `node scripts/init-diary-keys.mjs` 会生成以上三项。
- 同时保留 `scripts/diary-backup.mjs` 和 `src/lib/diary-crypto.mjs`，保持目录结构。离线工具只依赖 Node.js 和 PATH 中的 sqlite3 命令行程序，已在 Node.js 20 和 SQLite 3.45 上测试。
- 这是实例级密钥，能恢复该实例中所有用户的日记。若日后开放多人使用，应先明确告知用户。网站设置页只导出当前账号的日记。
- 验证器密钥 `TOTP_ENCRYPTION_KEY` 与上述密钥无关，迁移时也须保留。动态码、登录密码和登录恢复码都不能用来解密数据库。

## 日常使用

新建日记、编辑保存时，网站用随机数据密钥和 AES-256-GCM 分别加密标题和正文，绑定账号、日记 ID 与字段类型。每个字段的数据密钥分别使用服务端密钥和离线恢复公钥封装。时间、标签、心情、天气没有加密。数据库中已有的明文日记仍然可以读取。设置页可查看加密数量并下载明文 JSON。

这是服务端加密。服务器在登录授权后会解密正文，服务器或运行密钥被控制时仍可能泄露。搜索在内存中匹配解密后的内容，大量日记会增加搜索时间。不要把数据库、临时文件、明文导出或旧备份发到 Git。

## 从数据库副本离线恢复

先取得一致的 SQLite 备份。示例使用项目根目录下的相对路径，请把源库路径换成自己的备份。输入库以只读方式打开，输出文件必须不存在。

~~~powershell
node scripts/diary-backup.mjs recover ./backup.db ./.diary-recovery/owner.pem ./diary-backups/recovered.json
~~~

先创建输出父目录 `diary-backups`。导出文件包含所有日记的明文和原始字段，不包含用户密码或验证器信息。只要有一个加密字段校验失败，工具就会停止，不会导出不完整的结果。恢复不依赖网站、登录状态、服务器密钥或网络。

## 将旧日记加密到一个新数据库

在本机项目根目录操作，保留原库和密钥备份。工具读取本地 `.env.local` 的两项日记加密配置，目标是一个尚不存在的目录。

~~~powershell
node scripts/diary-backup.mjs encrypt-copy ./backup.db ./.diary-recovery/owner.pem ./diary-backups/encrypted-copy
~~~

输出为新目录内的 `encrypted.db`，原库不变。工具通过 SQLite 快照复制完整数据库，保留账号、标签、验证器和会话，只改写仍为明文的标题和正文，保留原有密文，逐篇验证两条解密路径。操作时临时副本可能含明文，请使用受保护的本地存储。切换前停止写入并确认快照包含最新记录，切换后用设置页核对总数，验证阅读、编辑和搜索。旧备份仍含明文，需要另行保护。
