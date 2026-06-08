# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 仓库当前状态

本仓库目前**只有设计规格，尚无实现代码**。在添加任何代码之前，先阅读：

- `docs/superpowers/specs/2026-05-14-personal-finance-v1-revised-design.md` — **当前权威 spec**，v1 修订版（极简到只服务"目标进展可见性"这一个痛点）。
- `docs/superpowers/specs/2026-05-14-personal-finance-design.md` — 历史版本，已被修订版取代，仅作背景参考。两份冲突时以修订版为准。

技术栈尚未选定（前端框架、本地服务运行时、ORM 等都未确定）。首次引入实现时需要先与用户对齐技术选型，再补充本文件的"开发命令"段落。

## 项目定位

**单人本地工具，回答一个核心问题：我离我的财务目标，是越来越近，还是越来越远。** 架构由三层组成：

- **前端 SPA** — 录入、列表、看板、趋势图、目标进度、状态徽章。
- **本地服务** — 数据读写、统计计算、目标差距与徽章状态判定。
- **SQLite** — 持久化账户、类别、流水、快照、目标。

用户在本机启动服务后通过浏览器访问。**不包含**登录、云同步、银行/支付宝自动导入、实时行情、外部通知、独立 Alerts 页面、周视图、预算系统、多目标。

## 核心领域概念

修改任何统计或数据逻辑前必须理解这些约定（详见修订版 spec "统计逻辑"段）：

- **净资产 = 总资产 − 总负债**；总资产/总负债按 `Category.kind` 派生，**只统计未归档账户**。`Account` 实体本身不存 kind，全部从所属 Category 派生。
- **余额快照（BalanceSnapshot）是净资产趋势的唯一数据源**。**流水（Transaction）不参与任何统计指标**，只是用户自己的财务事件记录。每次更新账户余额必须生成快照。
- **录入流水默认不自动改账户余额**：流水是事件记录；余额由用户在 Accounts 页主动更新触发快照。这是 v1 的刻意约束，避免双重维护。
- **流水类型 4 种**（修订版收窄）：
  - 单账户事件：`income` / `expense` / `investment_return` — 只用 `sourceAccountId`，余额相应增减。
  - 双账户事件：`transfer` — 必须同时有 `sourceAccountId` 和 `targetAccountId`，且不能相同。原 spec 的 transfer/investment_buy/investment_sell/repayment/borrow 五种全部并入 `transfer`。
- **目标曲线是线性插值**：`应达净资产 = 起始净资产 + (目标 − 起始) × 目标进度`，需处理"日期早于起始"（按 0）、"晚于目标"（按 100%）、"已超过目标净资产"（标记已达成）三种边界。
- **负债率除零保护**：总资产为 0 时显示"暂无"。
- **只支持月视图**：月按自然月，趋势固定近 12 个月。**不实现周视图、不实现周期切换控件**。
- **只支持一个激活 Goal**（`isActive=true`），多目标在范围之外。

## 状态徽章（替代独立 Alerts 页）

修订版砍掉了独立的 Alerts 页面、规则引擎、AlertRule 和 AlertEvent 实体。**唯一的预警形式**是 Dashboard 顶部的状态徽章，6 种状态：

1. 绿色"目标已达成"：当前净资产 ≥ 目标净资产
2. 灰色"尚未设置目标"：无 `isActive=true` 的 Goal
3. 灰色"暂无数据"：有目标但当月趋势点缺失
4. 绿色"目标进展中"：最新月差距 ≥ 0
5. 黄色"略有偏离"：最新月差距 < 0 且 上一月差距 ≥ 0（或只有一个月历史且差距 < 0）
6. 红色"明显偏离"：最近连续 ≥ 2 个月差距 < 0

不要为了"通用性"提前实现 `AlertRule` / `AlertEvent` 或负债率/支出/现金流类预警。

## 页面结构

**5 个主页面**，左侧固定导航：Dashboard（默认首页）/ Accounts / Transactions / Goals / Settings。Alerts 页已砍。修订版 spec 的"UI 设计基准"段列出 5 张高保真原型图路径（原 Alerts 原型不再使用）。

## 设计约束

- **桌面端优先**，信息密度中等偏高，主要金额和趋势必须在第一屏可读。
- **配色语义固定**：绿色=增长/在轨，黄色=略有偏离，红色=明显偏离/负债。白卡片、浅灰底、克制边框、8px 圆角。色彩只用在状态徽章、目标差距数字、负债显示。
- **金额必须 > 0**、账户名不能为空、转账两端不能相同、流水日期不能晚于今天 —— 这些校验在前后端都要做。
- **关联数据的账户/类别**：阻止物理删除，仅提供归档（设置 `archivedAt`）。无关联数据可物理删除。

## 范围红线

修订版 spec "不包含"段列出的能力（登录/多用户、云同步、自动导入、实时行情、外部通知、独立 Alerts/规则引擎、周视图、复杂预算、多目标、AI 建议、账户详情侧栏、现金流卡）**不要主动实现**。如果用户的需求落到这些范围里，先确认是要扩展 v1 还是放入"后续版本候选"。

## 技术栈

v1 已确定的选型。后续 writing-plans / 实现阶段以此为基线，调整需在 CLAUDE.md 同步：

**交付形态**
- **Electron** 桌面应用，main + preload + renderer 三进程
- 数据库文件路径：`app.getPath('userData')/personal-finance.db`（macOS：`~/Library/Application Support/personal-finance/`）
- 日志：**electron-log** 落盘到 `userData/logs/`

**主进程 (main)**
- Node.js + TypeScript
- **Drizzle ORM** + **better-sqlite3**（同步 API、Electron 标配）
- 迁移：**drizzle-kit generate**，应用启动时自动 apply pending migrations
- **zod** 校验 IPC 入参（schema 写在 `src/shared` 跨进程复用）
- **迁移文件必须手工 review**：drizzle-kit 在字段重命名场景下会产 DROP+ADD（丢数据），不能盲跑 `pnpm db:generate && git commit`；schema 改动后先 diff `drizzle/migrations/` 的新文件，必要时人工改 SQL（如 ALTER TABLE ... RENAME COLUMN）。

**IPC**
- **Vanilla `ipcMain.handle` / `ipcRenderer.invoke`** + 手写共享类型 contract（`src/shared/ipc/*.ts`）
- 不引 tRPC / electron-trpc
- handler 统一返回 `{ ok: true, data } | { ok: false, error: { code, message } }`

**渲染进程 (renderer)**
- **React 19 + TypeScript**
- **TanStack Query** 管服务端状态（IPC 结果缓存、失效、乐观更新）
- UI 状态用局部 `useState` / `useReducer`，不引 Zustand / Jotai / Redux
- **inline SVG** 画所有图表（趋势、sparkline、目标进度环、堆叠条），无图表库
- **date-fns** 处理月边界与日期运算

**金额精度**
- DB 列存 **INTEGER 分**（¥1.23 = 123）
- TS 类型 `number`（JS safe integer 远超个人理财范围）
- UI 工具：`formatCents(123456) → "¥1,234.56"` / `parseAmount("1,234.56") → 123456`
- 所有统计函数输入输出都是分（cents），spec 里 ¥1,000,000 在 DB 里是 `100000000`

**构建与打包**
- **electron-vite** 脚手架（单 `vite.config` 同时管 main/preload/renderer，HMR 通畅）
- **electron-builder** 打包 .dmg / .exe（v1 不强求出包）
- **pnpm** 包管理

**测试**
- **Vitest**：
  - 统计纯函数（spec "测试范围" 段全覆盖）
  - Drizzle 查询（内存 SQLite，每用例独立 db）
  - IPC handler 集成测试
- **Playwright** e2e 冒烟（创建账户 / 录流水 / Dashboard 趋势 / CSV 导出）

**代码质量**
- **ESLint**（typescript-eslint + react-hooks）+ **Prettier** 默认配置
- **simple-git-hooks** + **lint-staged** pre-commit 校验

**其他**
- CSV 导出：手写（5 张表数据量小）
- i18n：中文硬编码，不引 i18n 库
- 包体积：Electron 已经 100MB+，库选型不再以 bundle 优先

## 项目结构

```
src/
  main/        Electron 主进程：IPC handlers、Drizzle 查询、业务逻辑、日志
  preload/     contextBridge 暴露的薄 IPC wrapper
  renderer/    React SPA：pages/、components/、hooks/、styles/
  shared/      IPC contract、zod schemas、领域类型、统计纯函数
drizzle/       schema.ts、生成的迁移 SQL
docs/          spec、mockups、ADR
```

`src/shared` 是 main 和 renderer 共用代码的**唯一**位置，纯净不依赖 Electron / DOM / Node 特定 API（除 zod、date-fns）。

## 开发命令

- `pnpm dev` —— 启动 Electron 开发循环（main + renderer 同时热重载）
- `pnpm test` —— Vitest 单测 + 集成测试
- `pnpm test:watch` —— Vitest watch 模式
- `pnpm test:coverage` —— 覆盖率
- `pnpm test:e2e` —— Playwright e2e（先 build 再跑）
- `pnpm lint` —— ESLint
- `pnpm format` —— Prettier 全量格式化
- `pnpm db:generate` —— drizzle-kit generate（schema 改后跑这条产新迁移）
- `pnpm build` —— electron-vite build（不打包，仅产物输出到 out/）
- `pnpm build:mac` —— 出 macOS 包（.app + .dmg + zip，输出到 dist/）
- `pnpm build:win` —— 出 Windows 包（.exe）

### 打包配置约定（重要）

- **electron-builder 配置只有一处**：`package.json` 的 `build` 字段。曾经并存的 `electron-builder.yml`（脚手架默认、缺 `extraResources` 迁移文件打包）已删除，避免双配置歧义。改打包行为只改 `package.json#build`。
- **迁移文件靠 `extraResources` 打入包**（`drizzle/migrations → drizzle/migrations`），`src/main/db/migrate.ts` 启动时从 `process.resourcesPath/drizzle/migrations` 读，**动这块别删 extraResources**，否则装包后首启崩。
- **`build:mac` 会先跑 `scripts/prepare-dmgbuild.sh`**：`.npmrc` 的 `electron_mirror` 会经 `@electron/get` 泄漏到 dmg-builder bundle 下载并 404，脚本预拉该 bundle 到 `build/.dmgbuild/`（已 gitignore），再用 `CUSTOM_DMGBUILD_PATH` 让 electron-builder 跳过下载。electron-builder 升级后需同步脚本里的 `dmg-builder@x.y.z` 版本与 SHA-256。
- 当前签名为 **ad-hoc、未公证**，仅供本机/内部使用；对外分发需配 Apple Developer ID 证书 + notarization（`mac.notarize`）。默认只出 host 架构，跨架构（Intel/universal）需显式指定。

## 提交规范

遵循全局 `~/.claude/CLAUDE.md` 的约定：Conventional Commits、中文 subject、提交前向用户输出变更总结。本仓库已有的提交风格示例：`docs(design): 添加本地理财应用设计规格`。
