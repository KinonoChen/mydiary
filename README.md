<div align="center">

<a href="#-核心特性">
  <img src="src/app/icon.svg" alt="MyDiary 素笺松影" width="80" height="80" />
</a>

<h1>MyDiary · 素笺松影</h1>

<p>
  <strong>一座为「写很多年」而建的私人加密手账</strong><br />
  <em>A quiet, self-hosted journal for writing today and revisiting it years from now.</em>
</p>

<p>
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-15-1E372E?style=flat-square&logo=nextdotjs&logoColor=FAF8F3" alt="Next.js 15" /></a>
  <a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma_6-SQLite-52615B?style=flat-square&logo=prisma&logoColor=FAF8F3" alt="Prisma 6 + SQLite" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-52615B?style=flat-square" alt="MIT License" /></a>
</p>

<p>
  <a href="#-核心特性">核心特性</a> &nbsp;·&nbsp;
  <a href="#-隐私与备份">隐私与备份</a> &nbsp;·&nbsp;
  <a href="#-快速开始">快速开始</a> &nbsp;·&nbsp;
  <a href="#-离线恢复与迁移">离线恢复</a> &nbsp;·&nbsp;
  <a href="#-路线图">路线图</a>
</p>

</div>

![MyDiary 桌面端的「那年今日」与手机深色模式下的同一篇日记和重读批注](docs/images/cover.png)

> 去年写下「要是能在这里开间书店就好了。」<br />
> 一年后补了一句「今天，书店开门了。榕树下多了一把藤椅。」

MyDiary 是一本可以自己托管的私人日记。你可以随手记下今天，在某个平常的晚上翻回这一页，给当时的自己留几句话。

## ✨ 核心特性

### 那年今日 · 重读批注

在「那年今日」左右滑动，看看往年这一天写过什么。点「写下此刻感受」，就能直接在那篇日记下面写批注。

![从 2025 年翻到 2024 年的日记，点「写下此刻感受」，为旧船票的故事写下后续并保存](docs/images/memories.gif)

当天就能写，也可以隔几周、几年再来。每条批注都会标明日期和距原文的时间，日记原文和最后编辑时间保持不变。

### 日间素笺 · 夜间松墨

| 写日记 | 时间主线 |
| :---: | :---: |
| [![浅色书写页，记录收到明信片的心情和天气](docs/images/write.png)](docs/images/write.png) | [![深色时间主线，按日期排列书店开张前后的日记](docs/images/timeline.png)](docs/images/timeline.png) |

- **记录日常**　选好心情和天气，添几个标签。昨天忘了写，也可以选回那一天补记。
- **找回一页**　从月历或时间主线跳到某一天，也能用记得的几个字、标签或心情找回原文。
- **随机翻一页**　想不到要找什么，就随手翻开一篇。用「前一天」「后一天」接着读，自动跳过没写日记的日子。

<sub>以上截图和动图均取自 MyDiary，日记与批注内容均为虚构。</sub>

## 🔐 隐私与备份

- **保护账户**　支持动态验证码和按标签页解锁。
- **加密保存**　日记标题、正文和每条批注分别加密。日期、标签、心情和天气以明文保存。
- **带走日记**　可在电脑上导出自己的日记和批注。即使网站停止运行，也能用数据库备份和单独保管的恢复私钥[离线恢复](docs/diary-recovery.md)。

> [!IMPORTANT]
> MyDiary 使用服务端加密。服务器在你阅读和搜索时可以解密日记，因此不提供端到端加密。请只部署在你信任的服务器上。

---

## 🚀 快速开始

### 前置要求

- **Node.js** `20.6+`（初始化命令使用 `--env-file`）
- **pnpm**（推荐）或 **npm**
- **SQLite 3 CLI**（可选，仅在使用离线恢复 / 加密迁移脚本时需要）

### 1. 克隆仓库并安装依赖

```bash
git clone https://github.com/KinonoChen/mydiary.git
cd mydiary
pnpm install
```

### 2. 配置环境变量与加密密钥

先复制环境变量模板：

```bash
cp .env.example .env
```

然后在空白环境中生成日记双密钥配置（自动生成运行密钥与 3072-bit RSA 密钥对，并写入 `.env.local` 与 `.diary-recovery/owner.pem`）：

```bash
node scripts/init-diary-keys.mjs
```

> [!CAUTION]
> - `.diary-recovery/owner.pem` 是**所有者离线恢复私钥**，网站运行完全不需要它。请立即将其备份到独立的加密存储介质中离线保管，**切勿上传至服务器、提交到 Git 或与数据库备份存放在同一处**。
> - 已有加密日记的环境**切勿重新生成密钥**，迁移部署时须复用原始 `DIARY_ENCRYPTION_KEY`、`DIARY_RECOVERY_PUBLIC_KEY` 与 `TOTP_ENCRYPTION_KEY`。

生成其余随机密钥（可执行两次分别填入 `NEXTAUTH_SECRET` 与 `TOTP_ENCRYPTION_KEY`）：

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

#### 环境变量清单

| 变量名 | 必填 | 说明 |
| :--- | :---: | :--- |
| `DATABASE_URL` | ✅ | SQLite 数据库路径，例如 `file:./prisma/dev.db`（相对路径以 `prisma/` 为基准） |
| `NEXTAUTH_URL` | ✅ | 站点访问地址，本地开发为 `http://localhost:3000`，生产环境填写 HTTPS 域名 |
| `NEXTAUTH_SECRET` | ✅ | NextAuth 会话签名密钥（建议 32 字节随机十六进制字符串） |
| `REGISTRATION_INVITE_CODE` | ✅ | 注册邀请码；未配置时注册接口将返回 `503` 拒绝新用户注册 |
| `TOTP_ENCRYPTION_KEY` | ✅ | 64 位十六进制（32 字节）密钥，用于加密存储用户 TOTP 验证器凭据 |
| `DIARY_ENCRYPTION_KEY` | ✅ | 64 位十六进制（32 字节）服务端信封密钥（由 `init-diary-keys.mjs` 生成） |
| `DIARY_RECOVERY_PUBLIC_KEY` | ✅ | Base64 编码的 RSA-3072+ SPKI 公钥，用于写入离线恢复封装头 |

### 3. 从空库开始

新克隆的仓库不附带数据库。保留 `.env` 中默认的 `DATABASE_URL`，确认终端没有其他同名变量覆盖它。首次初始化会在 `prisma/prisma/dev.db` 创建空库，按顺序应用仓库中的迁移，不写入示例账号或日记。

> [!WARNING]
> 已有日记请先备份，并核对[迁移记录](docs/database-migrations.md)。旧版本曾跟踪 `dev.db`，更新前请将本地数据另存到仓库外。历史库不要直接套用本节命令，也不要接受重置提示。

```bash
# 生成 Prisma Client
pnpm db:generate

# 应用已有迁移，不生成新迁移
pnpm db:init
```

`pnpm db:init` 只接受默认本地开发库。遇到非空数据库时，它只检查迁移状态，不重放迁移、不重置数据。

<details>
<summary>可选：写入示例账号与演示数据（仅限空白测试库）</summary>

```bash
pnpm db:seed
```

> ⚠️ `prisma/seed.ts` 会先清空 `diaries`、`user_tags` 与 `users` 表，再创建示例账号 `demo@example.com` / `password123`。**请勿对存有真实数据的数据库执行此命令。**

</details>

### 4. 启动应用

```bash
# 开发模式（Turbopack）
pnpm dev

# 生产构建与启动
pnpm build
pnpm start
```

打开 [http://localhost:3000](http://localhost:3000)，使用你配置的 `REGISTRATION_INVITE_CODE` 注册账号，并在「设置」页绑定 Google Authenticator 动态码，即可开始书写。

> [!TIP]
> 生产部署时仅需向服务器提供运行期环境变量（无需 `owner.pem`）。升级已有数据库结构前，请先查阅 [docs/database-migrations.md](docs/database-migrations.md) 核对迁移记录，切勿对历史库盲目重放旧迁移。

---

## 🛟 离线恢复与迁移

备好 Node.js 和 `sqlite3`，就可以在本地恢复日记，无需启动网站。

<details>
<summary>展开离线恢复与旧库迁移命令</summary>

### 从 SQLite 备份离线恢复全部明文（含批注）

```bash
mkdir -p diary-backups
node scripts/diary-backup.mjs recover ./backup.db ./.diary-recovery/owner.pem ./diary-backups/recovered.json
```

- 以严格**只读**模式打开源数据库，输出文件不存在时才写入（权限 `0600`）。
- 导出内容包含每篇日记的完整明文标题、正文、原始字段及 `annotations` 批注数组，不包含用户密码或 2FA 凭据。
- 任一加密字段认证标签校验失败时立即中止，绝不产出残缺结果。

### 将旧明文数据库安全转换为加密副本

```bash
node scripts/diary-backup.mjs encrypt-copy ./backup.db ./.diary-recovery/owner.pem ./diary-backups/encrypted-copy
```

- 通过 `VACUUM INTO` 生成隔离快照并开启 `PRAGMA secure_delete=ON`，**原库保持只读不变**。
- 仅加密仍为明文的标题与正文，保留已有密文、账号、标签、验证器与会话，并对**运行密钥与离线私钥两条解密路径逐篇交叉校验**。

</details>

完整操作规范请阅读 [docs/diary-recovery.md](docs/diary-recovery.md)。

---

## 🧪 测试与验证

<details>
<summary>展开类型检查、单元测试与浏览器回归测试命令</summary>

端到端测试会从迁移文件创建临时空库，不依赖本地已有日记。

```bash
# 类型检查与代码规范检查
pnpm type-check
pnpm lint

# 认证限流、邀请码与登录防枚举测试
node --require tsx/cjs --test tests/auth.test.cjs

# 那年今日算法测试（跨年、闰日、夏令时、多时区）
node --import tsx --test tests/on-this-day.test.cjs

# 生产构建 + 2FA、标签页锁、双密钥加解密、批注与离线恢复端到端集成测试
pnpm build
node tests/two-factor.integration.cjs

# 附加 Playwright 浏览器 UI 与移动端视口回归测试
TEST_EDGE=1 node tests/two-factor.integration.cjs
```

</details>

---

## 📂 项目结构与脚本

<details>
<summary><strong>点击展开核心目录结构</strong></summary>

```text
mydiary/
├── docs/
│   ├── diary-recovery.md        # 加密原理、密钥保管与离线恢复指南
│   ├── database-migrations.md   # 数据库迁移登记与历史说明
│   └── roadmap.md               # 功能路线图与已实现开发记录
├── prisma/
│   ├── schema.prisma            # User / Diary / DiaryAnnotation / UserTag / NextAuth 模型
│   ├── migrations/              # SQL 迁移脚本
│   └── seed.ts                  # 开发演示数据种子
├── scripts/
│   ├── init-db.cjs              # 新开发库初始化与已有库状态检查
│   ├── init-diary-keys.mjs      # 初始化服务端密钥与 RSA-3072 恢复密钥对
│   └── diary-backup.mjs         # 零依赖离线明文恢复与旧库加密迁移工具
├── src/
│   ├── middleware.ts            # 会话路由保护与静态图标放行
│   ├── app/                     # Next.js App Router 页面与 REST API
│   │   ├── dashboard/           # 概览页（统计、月历、那年今日、随机翻一页）
│   │   ├── diary/               # 日记列表、新建、编辑与详情阅读（含批注与翻页）
│   │   ├── timeline/            # 按月时光轴
│   │   ├── search/              # 全文高亮搜索与多维筛选
│   │   ├── tags/                # 标签、心情与天气自定义管理
│   │   ├── settings/            # 2FA、标签页锁、加密状态、桌面端导出与时区设置
│   │   └── api/                 # 日记、批注、安全认证、统计、日历与导出接口
│   ├── components/              # 素笺松影 UI 组件与业务模块
│   └── lib/                     # 加密信封、TOTP、标签页锁、时区、那年今日与未保存保护
└── tests/                       # 单元测试与 Playwright 端到端回归套件
```

</details>

<details>
<summary><strong>点击展开常用 npm / pnpm 脚本</strong></summary>

| 命令 | 说明 |
| :--- | :--- |
| `pnpm dev` | 启动 Turbopack 开发服务器 |
| `pnpm dev:no-turbo` | 启动标准 Next.js 开发服务器 |
| `pnpm build` / `pnpm start` | 构建并启动生产服务 |
| `pnpm type-check` | 运行 `tsc --noEmit` 静态类型检查 |
| `pnpm lint` | 运行 ESLint 检查 |
| `pnpm db:generate` | 生成 Prisma Client |
| `pnpm db:init` | 从空库应用已提交的迁移 |
| `pnpm db:migrate` | 仅供开发者修改 Schema 后在独立开发库中生成迁移 |
| `pnpm db:push` | 将 Schema 直接同步至数据库 |
| `pnpm db:studio` | 打开 Prisma Studio 可视化浏览数据库 |

</details>

---

## 🗺️ 路线图

以下节选自 [docs/roadmap.md](docs/roadmap.md)，记录已落地的长期记忆特性与接下来的演进方向：

- [x] **「素笺松影」双主题界面** — 日间素笺与夜间松墨视觉系统、月历导航与移动端适配
- [x] **隐私与备份** — 加密保存、动态验证码、按标签页解锁与离线恢复
- [x] **那年今日** — 左右滑动，重读往年这一天或前后 3 天的日记
- [x] **重读批注** — 独立加密、保留原文与原时间、自动标注时间跨度
- [x] **随机翻一页 & 按日期翻页** — 跳过空白记录日，随时偶遇旧时光
- [ ] **加密草稿自动保存** — 防止意外关闭导致的长文损失
- [ ] **给未来的自己写信** — 设定解锁日期的时间胶囊
- [ ] **年度回忆录 & 人生章节** — 将整年或某一阶段的故事编织成册
- [ ] **关联日记与故事续篇** — 串联跨越数月的同一段经历
- [ ] **每年回答相同的问题** — 多年对照看自己想法的变迁
- [ ] **人物回忆录 / 书架阅读模式 / 照片与附件 / 本地 AI 回忆助手**

---

## 🤝 参与贡献

欢迎提交 Issue 讨论想法，或通过 Pull Request 一起打磨细节：

1. Fork 本仓库并创建特性分支（`git checkout -b feat/your-idea`）
2. 确保通过类型检查、Lint 与测试套件（`pnpm type-check && pnpm lint`）
3. 提交清晰简洁的 Commit 并发起 Pull Request（请勿提交 `.env*`、恢复私钥或含测试数据的数据库改动）

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源。

<div align="center">
  <br />
  <sub>Crafted with calm ink &amp; strong crypto · 愿每一页素笺，多年后依然安然可读</sub>
</div>
