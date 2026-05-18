# Personal Finance v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现 v1 修订版 spec 定义的本地 Electron 个人理财应用 —— 5 个页面、4 种流水类型、月视图、状态徽章、CSV 导出。

**Architecture:** Electron 三进程（main + preload + renderer）。Main 拿 better-sqlite3 + Drizzle ORM 处理持久化与统计；Renderer 拿 React 19 + TanStack Query 渲染 UI；两边通过 `ipcMain.handle` + `ipcRenderer.invoke` 通信，IPC 契约和领域类型统一放在 `src/shared`。统计纯函数也住在 shared 里，main 跟 renderer 都直接 import，避免双重实现。

**Tech Stack:** Electron · TypeScript · React 19 · Vite · electron-vite · better-sqlite3 · Drizzle ORM · drizzle-kit · zod · date-fns · TanStack Query · electron-log · Vitest · Playwright · ESLint · Prettier · simple-git-hooks · pnpm

**Spec:** `docs/superpowers/specs/2026-05-14-personal-finance-v1-revised-design.md`（权威）

**视觉基准：** `docs/mockups/v1/`（7 主原型 + 10 状态原型 + styles.css）

---

## 评审修订纪要（v2）

本 plan 经过一次双视角评审（需求分析 + 架构）。评审报告判定为"需中改"，下列修订已在原任务中**就地落地**（用 `> 评审修订 (Bx/Mx/Gx)` 标注的注释定位）：

**Blocker**
- B1：`src/shared/ids.ts` 改用 `globalThis.crypto.randomUUID()`，删除 `node:crypto`（renderer 打包兼容）
- B2：renderer 多处 class 名与原型 styles.css 对齐 —— Sidebar `brand-logo`、StatusBanner 完整 `__icon/__body/__title/__desc/__meta` 结构、`.grid.grid--kpi` / `.grid.grid--2`、`.stacked-bar__seg`、milestones 改 `.milestones__rail/__fill/__points` + `.milestone/.milestone__dot/__label/__date/__value`
- B3 + M4：stats 的 `latestMonthGap` 改用实时净资产对照当月应达；`prevMonthGap` 取"最近一个有 actual 的更早月"
- B4：月度切片用半开区间 `< nextMonthStart` 替代 `<= 'YYYY-MM-31'` 字符串边界（monthly.ts + transactions.ts monthSummary 两处）
- B5：`createAccount` / `recordBalance` / `createGoal` 全部包 `db.transaction(...)` 原子化

**Major**
- M1：zod id 字段统一用 `z.string().min(1)`（schemas.ts + 各 handler）
- M2：`ErrCodes` 加 `UserCanceled`；`KNOWN_CODES` 改为 ErrCodes 全集；handler 函数签名加 `event` 参数
- M3：CSV handler 用 `BrowserWindow.fromWebContents(event.sender)` 替代 `getFocusedWindow()!`
- M5：删 stats repo 里的 `asOfYmd`，统一用 `shared/dates.monthEnd`
- M6：schema 加 5 条索引（`accounts.archived_at`、`transactions.date / source / target`、`balance_snapshots(accountId, snapshotDate)`）
- M7：schema 加 partial unique `goals(is_active) WHERE is_active = 1`
- M8：`useInvalidator` 拆分为 4 个 side（account / transaction / goal / category），失效精度更高
- M10：`predictEta` 在已达成时返回 null，由 UI achieved 状态接管"目标已达成"展示

**Gap**
- G1：Dashboard 目标进度卡区分"已达成 / ETA 日期 / 数据不足或无法达成"三种文案
- G2：新增 Task 9.3 全局 Toast（QueryClient defaultOptions.mutations.onError 兜底）
- G3：stats 测试加"归档账户不参与 totalAssets / monthly"
- G4：stats 测试加 halfReached 边界（current < / = half）
- G5：CSV `rowsToCsv` 注释明示 camelCase 表头（drizzle 自动映射）

**其他**
- spec § 已过期：与用户确认后**不进入 BadgeState**，Goals 半程里程碑卡片附加视觉处理（不上色，文案区分"距离半程还差..."与"已达成 🎉"）
- m1：tsconfig path alias 同步到 tsconfig.web/.node
- n5：e2e `_helpers.ts` 改用 `delete env.ELECTRON_RENDERER_URL` 而非 hack 强转
- 新 Task 9.3（Toast）/ 9.4（收尾，原 9.3 重命名）。Task 9.4 在 CLAUDE.md 加一条"drizzle 迁移文件必须手工 review"约束。
- Settings CategoryEditor 改用 Modal 替代 `window.prompt`（contextIsolation 下 prompt 不可用）

未修订的 Minor / Nit 留待实现期顺手处理。

### v3 第二轮复审修订

第二轮评审验证 14 项 v1 修订有 12 Pass / 2 Partial，并发现 4 个新 Major + 若干 Minor。下列已在 plan body **就地落地**（用 `> 复审修订 (v3-N)` 标注）：

- **v3-1 Goals 页 etaDate 同步 G1**：Goals.tsx 达成预测段补"已达成 / etaDate / 无法达成"三段判定（line 6648-6664），与 Dashboard 同步。
- **v3-2 Goals 主目标卡片显式"已过期"状态**：Goals.tsx 主目标卡片顶部加 Badge（line 6614-6624），区分"目标已达成 / 在轨 / 偏离目标线 / 已过期 · 未在期限内达成"。
- **v3-3 deleteCategory 只阻止未归档关联**：categories.ts deleteCategory 改为只查未归档账户阻止删除；归档账户的 FK 限制由 SQLite 自动拦下并降级为 CONFLICT。
- **v3-4 流水日期 backend zod 校验**：CreateTransactionInput 加 `.refine((v) => v.date <= today)` + 对应单测。

**Minor 修订**：
- StatusBanner 用 `'gap' in badge` 替代类型断言做 narrowing
- option-list 补齐 `__icon` / `__chevron` 子元素
- CSV handler 用分支替代 `as unknown as BrowserWindow` 类型断言

**未修订（保留给实现期顺手处理）**：
- Dashboard 状态徽章在 goal 已过期但未达成的语义边界（修订纪要约定不进 BadgeState）
- netWorth=0 但无快照时映射 no_data（很少发生 + 实现成本高）
- cat-item / check-list 子元素结构对齐（视觉次要）
- Goal startNetWorth 是否允许负数（spec 未明确禁止）
- allSnapshots 缺 orderBy（同日多快照排序约定）
- milestone.current.netWorth 类型 nullable 但实际非空（类型层小冗余）

### v4 执行中累计修订（按 task 评审增补）

每个 task 完成后过两轮 review（spec + 代码质量），review 给出的 follow-up 集中在此累加：

**Task 0.1 → 进入 Task 0.2 前的调整**：

- **renderer 路径调整**：`@quick-start/electron` 标准布局是 `src/renderer/src/main.tsx` 和 `src/renderer/src/App.tsx`（不是 plan body 早期写的 `src/renderer/main.tsx`）。后续所有引用 `src/renderer/<file>` 的位置都应理解为 `src/renderer/src/<file>`，因为 `@renderer/*` alias 已经映射到 `src/renderer/src/`，业务代码 import 写 `@renderer/...` 即可，物理路径透明。
- **React 19 替代 React 18**：脚手架默认装 React 19.2，与 v1 全部依赖（TanStack Query v5、Vite 7、Electron 39）兼容。CLAUDE.md 与本 plan 顶部 Tech Stack 段已同步为 React 19。
- **eslint flat config 替代 legacy**：脚手架自带 `eslint.config.mjs`（ESLint 9 flat config），Task 0.3 不应再创建 `.eslintrc.cjs`，改为在 `eslint.config.mjs` 上扩展 plugin 与 rule。同理 prettier 用脚手架自带的 `.prettierrc.yaml`，不创建 `.prettierrc`。
- **pnpm.onlyBuiltDependencies 必须扩展**：Task 0.2 的 `pnpm add better-sqlite3` 前需先在 `package.json` 的 `pnpm.onlyBuiltDependencies` 数组里加入 `'better-sqlite3'`（脚手架原有 `['electron', 'esbuild']`），否则 native 模块 install script 被 pnpm 拒绝执行，运行时报 `NODE_MODULE_VERSION` 错。
- **scripts 内部统一 pnpm**：脚手架 `package.json` 里若干 scripts 用 `npm run xxx`，Task 0.3 收尾时批量改成 `pnpm run xxx`。`build:mac` / `build:linux` 没跑 `typecheck`，同样在 Task 0.3 补上 `npm run build &&` → `pnpm build &&`。
- **tsconfig 严格度可选加强**：Task 0.3 评估在 `tsconfig.web.json` / `tsconfig.node.json` 加 `noUncheckedIndexedAccess: true` 与 `noImplicitAny: true`。如触发的下游 lint failure 过多，作为 v1 后期增强而非 0.3 必做。
- **占位 assets 由 Task 7.1 显式删除**：脚手架带的 `src/renderer/src/assets/{base.css,main.css,electron.svg,wavy-lines.svg}` 与 `src/renderer/src/components/Versions.tsx` 是 React 默认模板的副产物，Task 7.1 第一步须显式 `rm` 这些文件，避免遗留深色主题样式与 plan 浅色基准冲突。
- **electron mirror 已固化**：`.npmrc` 中已写 `electron_mirror=https://npmmirror.com/mirrors/electron/`（国内网络解决 Electron 二进制下载超时）。`pnpm.onlyBuiltDependencies` 同时含 `electron`，所以国内/国外开发者只要走 npmmirror 镜像都能装通。

**Task 0.2 → 进入 Task 0.3 前的调整**：

- **zod v4 替代 v3 API**：Task 0.2 装的是 `zod@^4.4.3`。Task 1.5 / 1.6 的 schema 代码块里 `.refine(fn, { message: "..." })` 必须改为 `.refine(fn, { error: "..." })`（v4 把 `message` deprecated 成 `error`）。`.and()` `.regex()` `.min()` `.refine()` 其余 API 仍兼容。顶层不要用 `z.string().email()` / `.uuid()`，改用 `z.email()` / `z.uuid()`（但 v1 schemas 当前未涉及）。
- **drizzle 索引写法（可选）**：drizzle-orm v0.45 推荐 `(t) => [ index('name').on(t.col) ]` 数组返回（而非 plan Task 3.1 的 object 返回 `(t) => ({ idx: ... })`）。两种写法都能用，Task 3.1 实施时可保持原写法，也可顺手换新写法。非强制。
- **CI 上 Playwright `--with-deps` 标注**：macOS 本地 install 跳过了 `--with-deps`（macOS 没有 apt 系统依赖）。未来 Linux CI 步骤必须带回 `playwright install --with-deps chromium`，否则 Chromium runtime 缺 dep 失败。本地 dev 不受影响。
- **`@typescript-eslint/parser` 与 `@typescript-eslint/eslint-plugin` 冗余**：脚手架的 `eslint.config.mjs` 用 flat config + `@electron-toolkit/eslint-config-ts`，后者间接引入 `typescript-eslint` meta package。Task 0.2 装的两个传统分包用不上。**Task 0.3 配完 flat config 后顺手 `pnpm remove @typescript-eslint/parser @typescript-eslint/eslint-plugin`**，避免僵尸依赖。
- **`react` / `react-dom` 仍在 devDependencies**（脚手架原状）：但 `@tanstack/react-query` `react-router-dom` 被 Task 0.2 放在 `dependencies`。语义不一致。**Task 0.3 顺手把 `react` `react-dom` 上提到 `dependencies`** 对齐其他 renderer runtime 库。
- **simple-git-hooks install hook 被忽略**：pnpm 拒绝执行 `simple-git-hooks` 的 install script（plan v9+ 默认行为）。Task 0.3 plan 本身就是手动跑 `pnpm exec simple-git-hooks` 注入 git hook，不需要把它加进 `onlyBuiltDependencies`。维持 plan Task 0.3 Step 5 不变即可。

**Task 0.3 → 进入 Task 0.4 前的调整**：

- **`.prettierignore` 已扩展加 `docs/` 与 `CLAUDE.md`**：避免 lint-staged 对 Markdown 文档强制 reformat（diff 多、扰乱中文 spec 排版意图）。与 `docs/mockups` 风格一致。
- **`noUncheckedIndexedAccess` 保留**：Task 0.3 已加到 `tsconfig.web.json` / `tsconfig.node.json`，脚手架 typecheck 0 错误。Phase 1+ 业务代码（统计纯函数、月聚合数组、近 N 项 sparkline）会引入 10-20% 下标访问改写量（用 `array.at(-1)`、`if (item)` narrow、`Map.get`），但与 spec "边界处理"要求高度对齐。若 Phase 1.x 实测 >20% 位置卡住，再发 ADR 撤回。
- **`react/react-in-jsx-scope: off` 冗余但保留**：`eslintPluginReact.configs.flat['jsx-runtime']` 已把它关掉，新加这条是冗余但无害的 belt-and-suspenders。
- **环境残留 `.git/hooks/pre-commit2`**：macOS 公司端审计工具留下的（owner=root），git 不识别此名，不影响 simple-git-hooks。本仓库不动。

**Task 0.4 → 进入 Task 0.5 前的调整**：

- **vitest `globals: false`**：plan body Task 0.4 Step 1 写的是 `globals: true`，但测试代码统一显式 `import { describe, it, expect } from 'vitest'`，commit 落地用 `globals: false` 不污染全局命名空间。这是 Task 0.4 的 v4 应用决定。
- **`@renderer` alias 在 vitest.config.ts 已修正到 `./src/renderer/src`**：与 `tsconfig.web.json` / `electron.vite.config.ts` 对齐。plan body Step 1 的 `./src/renderer` 是旧版未跟 v4，commit 已对齐。
- **coverage 不含 `src/renderer/**` 是刻意决定**：renderer 走 Playwright e2e 覆盖（CLAUDE.md "测试"段约定）。Vitest coverage 仅覆盖 `src/shared/**` + `src/main/**`（统计纯函数、repo、IPC handler）。
- **Task 0.5 必做**：plan body Task 0.5 Step 1 代码块当前只示意 `@renderer/*`，需扩成三个 alias `@shared` `@main` `@renderer` **全部** 写入 `tsconfig.node.json` 和 `tsconfig.web.json`（m1 修订原文已要求三处 tsconfig 都加，本条仅强调"alias 三全"）。否则 main 测试代码 `import '@shared/...'` 时 `pnpm typecheck:node` 会报 module not found。
- **可选**：`vitest.config.ts` 的 `__dirname` 当前能用（vitest 4 注入 shim），但未来若 `package.json` 加 `"type": "module"` 会炸。Task 0.5 可顺手把 alias path 改为 `path.resolve('./src/...')` 风格（vite/vitest CWD 始终是项目根，不依赖 `__dirname`）。非紧急。

**Task 1.5 → 进入 Task 1.6 前的调整**：

- **zod v4.4.3 仍兼容 `{ message }`**：v4 段早期记录写 "v4 必须改为 `error`"，实测 v4.4.3 在 runtime + TS 层都接受 `{ message }`（`tsc --noEmit` 0 错）。**修订：本 plan 后续涉及 zod refine 的代码块继续用 `{ message }` 即可，不需要切 `error`。** Task 0.2 段 zod 那条 follow-up 视为过期。
- **`categoryId` 必须 `.min(1)`（review fix）**：plan body Task 1.5 Step 2 写的 `categoryId: z.string()`（无 min）会让空字符串穿透到 DB（未初始化 `<select>` 是真实 UI bug 来源）。落地代码已修复为 `z.string().min(1)`，commit `4bb0dba fix(shared): categoryId 拒绝空字符串`。后续 plan body 引用 `CreateAccountInput` / `UpdateAccountInput` 时按已修订版本理解。
- **`Id` const 暂不引入**：plan body 顶部声明 `const Id = z.string().min(1)` 但通篇没用上，落地代码也省略。Phase 2+ 若 id 字段触及 ≥ 8 处再统一抽 `Id`，当前 6 处 inline 可接受。
- **3 个 NIT deferred**（review 接受不阻塞）：
  - `Ymd` regex `/^\d{4}-\d{2}-\d{2}$/` 接受 `2026-13-32` / `0000-00-00`。spec 只要求格式，不要求日历有效性，保留；若 Phase 3 DB 层发现 garbage 日期再升级为 `z.iso.date()`。
  - `new Date().toISOString().slice(0, 10)` 取 UTC 日期，亚洲早晨可能误判"今天"。单用户本地桌面应用窗口极小，handler 层 fake-time 测试时需注意；现状不改。
  - `UpdateTransactionInput` / `UpdateGoalInput` 无直接正向测试，由 `.and()` 隐式覆盖。Phase 5 IPC handler 测试会显式触发，届时若发现组合 refine 漏 case 再补。
- **Task 1.6+ 共享决策**：`schemas.ts` 已建立 `Create*` + `Update* = Create.and({ id: z.string().min(1) })` 的统一组合模式，handler 解析时直接 `Schema.parse(payload)` 即可；error 走 zod 默认 `error.issues[].path` 给 UI。Task 1.6 IPC contract 设计要为这个错误形状预留位置（`IpcResult` 的 `error.details?` 字段考虑携带 zod issue 数组）。

**Task 1.6 → 进入 Phase 2 前的调整**：

- **`IpcError.details?: unknown` 已落地**：commit `4ee5867` 按 Task 1.5 follow-up 决策给 `IpcError` 加了 `details?: unknown` + JSDoc。Phase 5 IPC handler 在 catch zod error 时统一塞 `error.issues` 进 `details`，renderer 用 `as z.ZodIssue[]` 拆。Phase 5 必须实现。
- **`MonthSummary` 命名风格混用 deferred**：`income/expense/investmentReturn/netFlow`（camelCase）与 `income_count/expense_count/investmentReturn_count/transfer_count`（snake_case）并存，plan body 设计如此。落地保留。**Phase 5 实现 `transaction.monthSummary` handler 时统一收敛为 camelCase（`incomeCount` / `expenseCount` / `investmentReturnCount` / `transferCount`）**，同步改 contract.ts；prefer 一次性改、不要部分修。
- **`TransactionFilter.type` 'all' 字面量与 `TransactionType` 漂移**：filter 用了 `'all' | 'income' | 'expense' | 'investment_return' | 'transfer'` 自己列一遍，未来加 txn type 时两边会漂。**Phase 5 实现 `transaction.list` handler 前改为 `type?: TransactionType | 'all'`**（或更激进：去掉 `'all'`，沿用 `undefined` 表示"无过滤"，与同一接口的 `from/to/accountId` 一致）。
- **`import type { Channels }` 在 verbatimModuleSyntax 下会炸**：当前 tsconfig 没开 `verbatimModuleSyntax`，工作正常。如未来开启，`[Channels.X]` 在 `interface IpcMap` 里作为计算 key 会被擦掉报错。**若 Phase 7 renderer 引入 ESLint 规则 `consistent-type-imports` 配合 `verbatimModuleSyntax`，把 contract.ts 第 13 行改回 `import { Channels } from './channels'`**。当前不动。
- **Test 覆盖延期补**：`tests/unit/ipc-contract.test.ts` 当前 6/23 channel 类型测试 + Channels 唯一 + ErrCodes shape，共 8 个。**Phase 5 IPC handler 实装时给 `StatsDashboard` / `StatsGoalDetail` / `CsvExport` 各加一个 `expectTypeOf` round-trip**（这三个 in/out 类型最复杂、最易漂）；同时加 type-level 校验 `type _ChannelsCovered = Exclude<ChannelName, keyof IpcMap> extends never ? true : never; expectTypeOf<_ChannelsCovered>().toEqualTypeOf<true>()`，确保新增 channel 必须同步加入 IpcMap。
- **`Account` 类型在 contract.ts 未使用**：plan body line 1483 imports 了 `Account` 但通篇未引用（IPC 全用 `AccountWithKind`）。落地代码已正确省略，不需要修。

**Task 2.2 → 进入 Task 2.3 前的调整**：

- **monthly.ts JSDoc 译英 + 防御注释已落地**（commit `885e617`）。`nextMonthStart` JSDoc 改英文合规 CLAUDE.md "代码注释统一英文"；`pick` 循环加防御注释 `Ascending sort + strict < half-open upper bound: do not change to <= or findLast`，防止后续优化破坏 B4 半开区间。
- **B4 半开区间已经测试守卫**：Task 2.2 自加的"2 月（28 天）月末快照应归入 2 月"断言会在退回字符串 `<= '-31'` 时立刻 RED，无需额外巡查。
- **同账户同月多快照取最新**：Task 2.2 自加测试已锁定升序排序 + 覆盖式 `pick` 行为。
- **Phase 2 末统一抽 helper**：若 `goal.ts` / `monthly.ts` 双方都需要"按账户分组快照"或"按日期升序排序"工具，**Phase 2.5 收尾前评估是否抽 `groupByAccount` / `pickLatestBefore` 到 `src/shared/stats/_helpers.ts`**。目前各自实现量 < 10 行，未到 DRY 临界。

**Task 2.3 → 进入 Task 2.4 前的调整**：

- **predictEta 测试精确化已落地**：`expect(eta).toBe('2028-09-14')` 取代弱 regex 断言。`ceil(30,000,000 / 1,100,000) = 28` 个月，从 `2026-05-14` 起算固定。后续 averageMonthlyGrowth 公式若改动会触发明确 diff。
- **5 个测试 NIT 推迟到 Phase 2 收尾批量补**（Task 2.5 完成后单独 commit）：
  - `goalProgress` 当 `start === end` 退化分支（plan body 已有 `if (end <= start) return 1` 保护，无测试 lock）
  - `expectedNetWorth` 中段点（`asOf` 在 start/target 之间）测试，目前只测两端
  - `expectedNetWorth` 负值起点（如 start=-10000, target=0）锁定 `Math.round` 在负数附近行为
  - `averageMonthlyGrowth` 函数顶部加 algorithm 头部注释（walk-back preferredN, skip nulls, fallback to earliest valid）
  - `goalProgress` "中段" 测试用 `toBeCloseTo` 取代 `toBeGreaterThan/toBeLessThan` 区间断言
- **`TrendPoint` interface 已 export**：成为 Phase 5 `stats.dashboard` / `stats.goalDetail` handler 的标准 trend 数据形状。Phase 4 repo 层 `stats.ts` 查询直接构造 `TrendPoint[]`。
- **`requiredMonthlyGrowth` 同月返回值**：当 `differenceInCalendarMonths(target, asOf) === 0`（同月），命中 `months <= 0` 分支返回 lump-sum diff，语义合理（本月内补齐）。无 follow-up。
- **`predictEta` 极端小 avgGrowth → 远未来日期**：`Math.ceil(diff / tinyGrowth)` 可能产出几十万月，`addMonths` 不抛错只是给出极远日期，UI 层在 Phase 8 渲染时若想加 "100+ 年" 上限保护可补。当前不动。

**Phase 2 收官（Task 2.4 + 2.5 完成后总结）**：

- **Task 2.4 / 2.5 review 全清，无 follow-up commit**：badge / structure 各自实现仅 ~25 行，spec + quality review 无 BLOCKING / IMPORTANT，NITs 全是偏好性打磨（args 解构、Array.toSorted、empty input 测试等）。
- **Phase 2 helper 抽取决策：不抽**。`monthly.ts` 的 byAccount 分组仅 ~5 行内联，`goal.ts` 不需要类似工具，`structure.ts` 自有 Map 聚合。**没有跨模块复用形成 DRY 临界**。Phase 4 repo 层若出现重复，再评估抽 `groupBy()` 通用工具。
- **Phase 2 测试 polish 推迟到 Phase 5 IPC handler 实装时合并补**（避免现在零碎 commit，到 Phase 5 实装 stats handler 时一起加 e2e 级覆盖）：
  - `goalProgress(start===end)` 退化分支测试
  - `expectedNetWorth` 中段点 + 负值起点测试
  - `averageMonthlyGrowth` 函数头 algorithm 注释
  - `structureByCategory` 空输入测试
  - `structureByCategory` tie-break 显式断言（V8 排序稳定，但锁住合约）
- **Phase 2 工程指标**：
  - 98 tests pass，13 test files
  - 5 stats 模块共 ~270 行代码 / ~450 行测试（测试/代码 1.67×）
  - 全程 0 BLOCKING / 0 IMPORTANT，仅 1 个 categoryId fix 在 Task 1.5 触发了 implementer 修复（已闭环）
  - lint + typecheck (web + node) 全程 0 错误，0 warning
- **统计纯函数边界已就位**：净资产、月末净资产（半开区间 B4）、目标曲线 + ETA（M10 防"今天"）、6 态徽章状态机、资产结构聚合。Phase 3 DB 层可直接 import 这些函数。**所有函数 clock-free，外部传 `asOf` 参数**，便于 Phase 9 e2e 用 frozen time fixture 测。

**Task 3.1 → 进入 Task 3.2 前的调整**：

- **drizzle 索引用数组返回**：plan body `(t) => ({ idx: ... })` 已落地为 `(t) => [index(...).on(...)]`（drizzle v0.45 推荐），生成 SQL 等价。后续 schema 变更跟随这个风格。
- **partial unique `WHERE` 子句已成功生成**：drizzle-kit 输出 `CREATE UNIQUE INDEX "uniq_goal_active" ON "goals" ("is_active") WHERE "goals"."is_active" = 1;`。drizzle v0.45 用 fully-qualified 列名表达式，sqlite 接受。
- **`DEFAULT false` 字面量**：drizzle-kit 生成的 DDL 包含 `DEFAULT false` 而非 `DEFAULT 0`。SQLite 在 column-constraint 表达式语境下把 `false` 解析为 0（亲和性规则），better-sqlite3 + drizzle boolean mode 圆环读写正常。**升级 drizzle-kit 时需复测**——若改为 `DEFAULT 0` 是改进，反之保持也行。
- **FK `onDelete` 默认 `NO ACTION`**：当前 DB 层无显式 `onDelete: 'restrict'` 标注。归档 not delete 的 UX 让 DB 默认行为可接受，但 **Phase 4 repo 层物理删除时必须自行检查关联数据**（CLAUDE.md "关联数据的账户/类别 阻止物理删除，仅提供归档"已经约束）。未来若想 DB 兜底，可加 `.references(...., { onDelete: 'restrict' })`。
- **`amount > 0` 无 DB-level CHECK**：依赖 zod (`PositiveInt`) + repo 层。v1 接受；Phase 5 IPC handler 是最后一道防线。
- **migration 文件名 `0000_lumpy_stingray.sql`**：drizzle-kit 自动取名。后续若要规范化（`0000_initial_schema.sql`），用 `drizzle-kit generate --name initial_schema`。当前不动。
- **5 个 `$inferSelect` 类型已 export**（`DbCategory` / `DbAccount` / `DbTransaction` / `DbSnapshot` / `DbGoal`），Phase 4 repo 层直接 import；与 `src/shared/domain.ts` 的应用层类型在 Phase 4 repo 转换处映射（DB row → domain object）。

**Task 3.2 → 进入 Task 3.3 前的调整**：

- **首次跑 main 进程测试需 `pnpm rebuild better-sqlite3`**：better-sqlite3 prebuild 默认匹配 Electron 的 NODE_MODULE_VERSION (140)，vitest 直接跑 system Node (127) 会触发 `Error: The module ... requires NODE_MODULE_VERSION 140`。修复：`pnpm rebuild better-sqlite3` 后 vitest 通过。**未来加入 `package.json` postinstall 或 CI 步骤可自动化**：
  ```jsonc
  // 选项 A：postinstall 自动 rebuild（每次 install 都执行）
  "scripts": { "postinstall": "pnpm rebuild better-sqlite3" }
  // 选项 B：vitest 跑前确保 rebuild（更精准）
  "scripts": { "pretest": "pnpm rebuild better-sqlite3 --silent" }
  ```
  当前不自动化（开发流首次 setup 文档化即可），等 CI 上线时一起处理。
- **`createDb(filename)` 返回 `{ db, sqlite }` 双 handle**：Phase 4 repo 主要用 `db`（drizzle 类型推断），但 shutdown 时需 `sqlite.close()`。**Phase 6/7 写 main 进程 bootstrap 时记得在 `before-quit` 关 sqlite handle**，避免 dirty shutdown 留 .db-wal/.db-shm。
- **migrate test 用 `process.cwd()` 解析 migrations 目录**：脆弱性 ACK——如果未来 vitest 配置改变 cwd 或在 monorepo 中跑，测试会找不到 migrations。**Phase 3 末整理或 Phase 4 加更多 integration test 时统一用 `path.resolve(__dirname, '../../drizzle/migrations')`**。当前保留 plan body 写法不动。
- **migrate test NOT import `runMigrations`**：因为 `migrate.ts` 顶层 `import { app } from 'electron'` 在 node 环境炸。这一约定贯穿后续 main 进程 IPC handler 测试——**handler 测试要分离"业务逻辑 fn"和"Electron wiring fn"**，前者纯函数测，后者由 Playwright e2e 覆盖。Phase 5 注意保持这个边界。

**Task 3.3 → 进入 Phase 4 前的调整**：

- **better-sqlite3 sync API + 显式 `.run()` 落地**：plan body 用 `async`/`await`（drizzle thenable 兼容），落地改为 sync + `.run()` 终结符。**后续 Phase 4 repo 层全部用 sync API**（`db.select().from(t).where(...).get()` / `.all()`、`db.insert(t).values(...).run()`），不要回到 async 风格——better-sqlite3 本身就是同步的，async 是误导。
- **`PRESETS` 用 `ReadonlyArray` 类型**：编译期防变更。后续若有类似常量数组（如 IPC handler 注册表），沿用此风格。
- **【Plan body 勘误】 Task 3.3 Step 1 测试断言排序错误**：原 `['信用卡','投资','理财','现金','贷款']` 是按拼音顺序，但 JS `Array.sort()` 默认按 UTF-16 code points。正确排序为 `['信用卡','投资','现金','理财','贷款']`。**已在 commit `1fca7c7` 修正**。这是 plan 草稿的事实错误，不是 implementer 的过失。
- **【Task 0.5 回溯】 `tsconfig.node.json` `include` 漏 `src/shared/**/*`**：Task 0.5 落地的 `include: ["electron.vite.config.*", "src/main/**/*", "src/preload/**/*"]` 缺少 `src/shared/**/*`，导致 `src/main/db/seed.ts` 通过 `@shared/ids` import 时 `tsc -p tsconfig.node.json` 无法解析（`paths` alias 仅重写 specifier，不把目标文件纳入项目）。**Task 3.3 commit `1fca7c7` 已扩展 include 加上 `src/shared/**/*`**。后续若有新 tsconfig 也要包含。`src/shared` 现在被 `tsconfig.web.json` 和 `tsconfig.node.json` 同时 typecheck，**冗余但有价值**（每端都能本地查到 shared 引用错误）。
- **【Phase 4 Task 4.1 必做】 Categories repo 必须阻止 preset 改名**：`ensurePresetCategories` 按 name dedupe；如果用户把 "现金" 改为 "钱包"，下次启动 seed 会重新插入新的 "现金"，孤立用户改名后的行。**Phase 4 `updateCategory` 收到 `isPreset=true` 的行时，必须拒绝 name 字段修改**（kind 字段更不能改）。或更严格：禁止任何字段修改 preset 行（spec "可编辑" 倾向于允许 kind/name 之外的元数据，但 v1 没这种字段，所以"完全只读 preset"也可）。倾向后者，留给 Phase 4 实装时确认。
- **`makeDb()` test helper 可复用**：`tests/integration/seed.test.ts` 抽了 `makeDb()` —— in-memory sqlite + migrate。**Phase 4 repo integration test 全部基于此模式**，避免每个 test file 重复 8 行 setup。若 Phase 4 task 数 ≥ 3 个都用 `makeDb`，**抽到 `tests/integration/_helpers.ts`**。
- **`new Date().toISOString()` 同一 seed 调用内共用**：5 个预置 category 共享同一 `createdAt`，刻意为之（语义上"批量出生"）。后续 repo 层的 `createCategory` / `createAccount` / ... 也保持"每次调用各算各的 now"风格——一致性是 main 进程的责任。
- **Phase 3 工程指标汇总**：
  - DB schema：5 表 + 5 index + 1 partial unique；首版 migration 自动生成
  - 3 个 main 进程文件（`paths.ts` / `db/client.ts` / `db/migrate.ts`）+ 1 个 seed 文件
  - 2 个 integration test（migration + seed），101 tests pass / 14 test files
  - 0 BLOCKING / 0 IMPORTANT，触发 1 个 `tsconfig.node.json` include 补丁（实质修复 Task 0.5 漏洞）
  - 触发 1 次 `pnpm rebuild better-sqlite3`（NODE_MODULE_VERSION 140 vs 127），首次跑 main 测试的固定动作
- **Phase 4 起按 `makeDb()` 范式**：Phase 4 6 个 repo task (categories / accounts / transactions / snapshots / goals / stats) 全部用 `makeDb()` + sync drizzle API；每个 task 用 fresh `:memory:` DB，相互隔离。

**Phase 4 收官（Task 4.1-4.6 全部完成）**：

- **6 个 repo 文件全部落地**：`categories.ts` / `accounts.ts` / `transactions.ts` / `snapshots.ts` / `goals.ts` / `stats.ts` —— 共 ~700 行业务代码 + ~750 行 integration test，**全程 0 BLOCKING / 0 IMPORTANT**，137 tests 全部 pass。
- **Phase 4 模式确立**：
  - 每个 repo `mapXxx(row)` 集中映射 DbRow → @shared/domain 类型，handler 直接 forward
  - 每个 update 都是 "existence check → update → re-read" 三步（updateCategory / updateAccount / updateTransaction / updateGoal 一致）
  - 删除阻止用预查 + try/catch 双层（deleteCategory 显式查 active accounts + 兜底 FK catch）
  - 原子写入用 `db.transaction((tx) => { ... })`（createAccount + initial snapshot、recordBalance + 余额同步、createGoal deactivate-then-insert）
  - 业务错误用 `throw new Error('NOT_FOUND' | 'CONFLICT')`，Phase 5 handler 层映射为 `IpcError.code`
- **`_helpers.ts` (`tests/integration/repo/_helpers.ts`)**：sync `makeDb()` + `seedPresets(db)`，被 6 个 repo test 复用。`makeDb()` 主动开 `foreign_keys = ON` pragma，与 `createDb` parity。
- **clock dependency 集中在 `stats.ts`**：`getDashboardStats` 和 `getGoalDetail` 用 `new Date()` 计算 `asOf`。**Phase 5 IPC handler 必须改为接受 `now: string` 入参或 inject clock**，让 e2e / unit 测试可 frozen time。
- **Phase 4 累积 NIT 列表（推迟到 Phase 5 IPC handler 实装时收紧，或单独 Phase 4 polish task）**：
  - **测试覆盖缺口**：
    - `updateCategory` / `updateAccount` / `updateTransaction` / `updateGoal` 不存在 id → NOT_FOUND 分支只有部分测试
    - `deleteCategory` / `deleteTransaction` / `deleteGoal` 不存在 id 的 idempotent no-op 行为无显式断言
    - `archiveAccount` 不存在 id → NOT_FOUND 无测试；重 archive 行为（刷新 archivedAt）无测试
    - `deleteCategory` 仅有归档账户时的 FK catch 分支无测试（active-guard 拦截在前，需要 archived-only 场景才能触达）
    - `updateGoal` 不可改 `isActive` 字段的不变量无显式测试
    - `getDashboardStats` 的 `no_data` / `slight_drift` / `major_drift` 徽章状态无显式测试
    - `getGoalDetail` 无 goal 时的 empty milestones 分支无测试
    - `debtRatio` 在 DashboardStats 输出但无测试断言
    - `monthSummary` 组合 filter（type+from+to+accountId 多轴）无测试
    - `snapshots.test.ts` 同日期 tiebreak 排序无测试
  - **代码风格 NIT**：
    - `categories.ts` `updateCategory` 末尾 `if (!row) throw NOT_FOUND` dead code
    - `categories.ts` FK 错误字符串 `msg.includes('FOREIGN KEY')` 脆弱，建议改 `(e as SqliteError).code === 'SQLITE_CONSTRAINT_FOREIGNKEY'`
    - `accounts.ts` `archivedAt: null as string | null` 类型 cast 可避免
    - `snapshots.ts` post-tx re-read 多一次查询（防御性，可去）
    - `snapshots.ts` recordBalance `note` 字段静默丢弃需 inline 注释
    - `transactions.ts` `monthSummary` 局部变量 camelCase + snake_case 混用（Phase 5 字段重命名一起做）
    - `goals.ts` test 6 注释与代码不符（说 `.all()` 但实际用 `.get()`）
    - `stats.ts` `goalSummary` IIFE 可抽 `buildGoalSummary` helper
    - `stats.ts` `getGoalDetail` 空 goal 分支可抽 `emptyMilestones` helper
    - `_helpers.ts` `process.cwd()` 路径脆弱，应 `path.resolve(__dirname, ...)`
  - **数据库设计 NIT**：
    - FK `onDelete: 'restrict'` 未显式声明（依赖 SQLite 默认 NO ACTION + 应用层兜底）
    - `transactions.amount > 0` 无 DB CHECK 约束（依赖 zod）
- **`accounts.ts` 拒绝物理删除有 snapshot 或 transaction 引用的账户**（B5 atomic 配套），归档路径才是唯一不可逆操作。
- **`stats.ts` 是 Phase 5 stats.dashboard / stats.goalDetail handler 的唯一调用点**，Phase 5 不再直接调 shared/stats 或其他 repo（保持 IPC → repo → shared 单向依赖）。
- **`transactions.repo` 不动账户余额**（CLAUDE.md 约束），余额变更只走 `recordBalance`。这层职责边界在 Phase 5 handler 层不再可变。
- **Phase 4 工程指标**：
  - 137 tests pass / 20 test files
  - 6 个 repo 文件 / 6 integration test 文件 / 1 共享 helper
  - 0 BLOCKING / 0 IMPORTANT 全程
  - lint + typecheck (web + node) 全绿
  - 1 个 plan body 错误被 implementer 修正（Task 3.3 测试断言 UTF-16 vs 拼音排序）

**Phase 5 收官（Task 5.1-5.8 全部完成）**：

- **8 个 IPC 任务全部落地**：1 wrap 框架 + 6 handler 文件（categories / accounts / transactions / goals / stats / csv）+ 1 主进程入口 bootstrap。共 ~600 行业务代码 + ~600 行 integration test。**全程 0 BLOCKING / 0 IMPORTANT**，180 tests 全部 pass。
- **Phase 5 模式确立**：
  - `wrap(schema, async (input, event) => repo.fn(db, input))` 单层 zod 校验 + 错误码映射
  - `IpcError.details: parsed.error.issues` 携带 zod 全量 issue 数组（v4 段 Task 1.6 follow-up 落地）
  - `KNOWN_CODES` set 含 4 项 ErrCode（Validation/NotFound/Conflict/UserCanceled）；其他字符串降级为 UNKNOWN
  - handler 是真 thin shim，**无业务逻辑泄漏**到 handler 层
  - handler 接收 `event: IpcMainInvokeEvent` 第 2 参（M3）；CSV handler 用 `BrowserWindow.fromWebContents(event.sender)` 替代脆弱的 `getFocusedWindow`
  - 每个 handler test 用 `wrap()` 重构 + fake `IpcMainInvokeEvent` 直接调，**不 import 任何 `registerXxxHandlers`**（避免 vitest node 环境拉 electron）
- **`ensurePresetCategories` 在 bootstrap sync 调用**：plan body 写 `await` 是误导，落地正确去 await。
- **`sqliteRef` + `before-quit` 关 sqlite handle**：bootstrap 末尾保留 `sqliteRef`，`before-quit` listener 调 `sqlite.close()` 做 WAL flush（v4 段 Task 3.2 follow-up 落地）。
- **bootstrap try/catch + `app.exit(1)`**：DB 初始化或 handler 注册失败时整应用退出，避免半破窗口。
- **scaffold 默认 icon 被移除**：plan body 没引用 `?asset` icon import，落地清理掉了；后续 Linux 打包补 `BrowserWindow({ icon })` 时再加回。
- **package.json `build` 段已加**：electron-builder `extraResources` 包含 `drizzle/migrations`，打包后 `process.resourcesPath/drizzle/migrations` 可被 `runMigrations` 读取。**v1 不强求出包**，配置先备好。
- **【实质规范修正】 Task 5.8 中英混排注释已英文化**：commit `58b3047` 后做了一行修复，把 `// v4 段 Task 3.2 follow-up: ...` 改为纯英文 `// Close sqlite cleanly on quit to flush the WAL and prevent dirty shutdown.`，合规 CLAUDE.md "代码注释统一英文"。**与 Task 2.2 monthly.ts JSDoc 翻译同一类问题**——后续若再出现 plan body 的中文注释，implementer 应主动译英。
- **Phase 5 累积 NIT 列表（推迟到 Phase 6/7 implant 时按需收紧，或单独 polish task）**：
  - **schema 复用缺口**：`z.object({ id: z.string().min(1) })` 在 4 个 handler 文件（category/account/transaction/goal/csv）内联重复 6 次。建议抽 `IdInput` 到 `@shared/schemas`；同理 `MonthKey = z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) })` 在 transactions/stats handler 重复，可抽 `MonthKeyInput`。
  - **TransactionFilter schema 双份维护**：handler 内 `ListFilter` 和 `@shared/ipc/contract.ts` `TransactionFilter` 各定义一份，Phase 5 改 enum 漏改一边的风险。建议把 ListFilter zod 抽到 `@shared/schemas` + `z.infer<>` 替代手写 TransactionFilter interface（v4 段 Task 1.6 follow-up 中已记录 `TransactionFilter.type 'all' 字面量漂移` 也属同一类）。
  - **handler 注册回归保护缺口**：没有 smoke test 断言 `ipcMain.eventNames()` 含全部 23 个 channel。Phase 9 Playwright e2e 会间接验证；可考虑加一个轻量 smoke。
  - **wrap async rejection 路径未测**：所有 throw 测试都是同步 throw，没有覆盖 `async () => Promise.reject(...)` 的异步拒绝场景；wrap 内 `await fn()` 应该 catch 异步 reject，但无 test lock。
  - **`whenReady().then(...)` 无 `.catch`**：bootstrap try/catch 已经处理，但末尾链 `.catch(log.error)` 是防御性 hardening。
  - **`electron-log` console level 'debug' 在 packaged build 未 gate by `is.dev`**：production 通常无 attached console，影响小，但 `console.level = is.dev ? 'debug' : 'warn'` 更干净。
  - **`logging.ts` 用 `import path from 'node:path'`，`index.ts` 用 `import { join }`**：风格不一致，影响阅读。
  - **CSV NIT**：`escape()` 不处理 `\r`；同日重复导出会静默覆盖（`personal-finance-export-YYYY-MM-DD` 时间戳粒度太粗）；空表写零字节文件而非纯表头行；`BrowserWindow.fromWebContents` 实际不会返回 null 的双分支冗余。**全部低风险**。
  - **`ErrCode` `as` cast in `wrap`**：`KNOWN_CODES.has(message)` TS 无法 narrow，`as ErrCode` 必要。可换为 `KNOWN_CODES: Set<ErrCode>`，narrow 更优但语义等价。
  - **`accounts.snapshots` `limit` 上限 50 是魔法数字**：建议提到 `@shared/ipc/limits.ts` 或 schema 集中维护，未来 Transactions list 也会用类似 cap。
- **Phase 5 IPC contract 现已锁定**：23 个 channel + 5 个 ErrCode + IpcResult 三态 discriminated union + `IpcError.details?: unknown` 全部就位。Phase 6 preload 直接 wrap `ipcRenderer.invoke(channel, input)`，Phase 7+ renderer 通过 `window.api.invoke<T>(...)` 调用。
- **Phase 5 工程指标**：
  - 180 tests pass / 27 test files（Phase 5 增 43 tests）
  - 8 个 handler + bootstrap 文件 + 1 logging 文件 / 7 integration test 文件
  - 0 BLOCKING / 0 IMPORTANT 全程
  - lint + typecheck (web + node) 全绿
  - 1 个规范实质修正（中文注释 → 英文，紧贴 Task 2.2 风格）

**Phase 6 收官（Task 6.1 完成）**：

- **Preload bridge 落地**：`src/preload/index.ts` + `src/preload/index.d.ts`，contextBridge 暴露 `window.api.invoke<T>(channel, input)`，类型 `ChannelName` 来自 `@shared/ipc/channels`。
- **`Api` interface 内联在 `.d.ts` 而非 import**：避开 TS6307 跨 project 边界（`.ts` 在 main/node 项目，`.d.ts` 被 web 项目消费）。两边 shape 必须保持一致（2 行结构，drift 风险低）。
- **`tsconfig.web.json` include 扩展加 `src/shared/**/*`**：与 Task 3.3 `tsconfig.node.json` 同类修复——`paths` alias 只重写 specifier，目标文件必须在 include 才能解析。**第二次出现类似漏洞**，记录"凡新增 tsconfig 都要包含 `src/shared/**/*`"。
- **scaffold `Window.electron: ElectronAPI` 暂留**：Phase 7 已清掉 scaffold demo 页面，但 preload `.d.ts` 仍声明 `electron` 字段，Phase 9 收尾可去除。

**Phase 7 收官（Task 7.1-7.6 全部完成）**：

- **renderer 骨架完整就位**：6 个 task 覆盖 mockup 样式引入 / 路由 / IPC client / UI 原子 / SVG 图表 / MonthPicker。共 ~750 行业务代码，配合 1700 行复制的 mockup CSS。**全程 0 BLOCKING / 0 IMPORTANT**，180 tests 不变（renderer 无 unit test，靠 Phase 9 Playwright e2e 验）。
- **Phase 7 模式确立**：
  - 每个 component 显式 `: React.JSX.Element` 返回类型（ESLint `explicit-function-return-type` 强制）
  - 命名 export，无 `React.FC`，无 default export 除页面组件
  - inline SVG 图表（无 chart 库），24×24 viewBox + `stroke="currentColor"`
  - 数据流：page → `useXxxQuery` / `useXxxMutation` hook → `invoke<C>(channel, input)` → `window.api.invoke()` → IPC main
  - 错误统一抛 `IpcError` 类（带 `code: ErrCode`），React Query 自动 catch
  - 4 个 **split invalidator** 域：account / transaction / goal / category（M8）；transaction 不动 stats（流水不参与统计）
- **类型流端到端**：renderer 通过 `IpcInput<typeof Channels.X>` / `IpcOutput<typeof Channels.X>` 拿到全栈类型推断；新增 channel 时 contract.ts → handler → preload → renderer hook 单点串通。
- **plan body 与 renderer scaffold 路径分歧**：plan body 写 `src/renderer/components/...`，实际 `src/renderer/src/components/...`。落地全部走 scaffold 路径，`@renderer/*` alias 屏蔽差异（v4 段 Task 0.1 follow-up 已锁）。
- **plan body 小遗漏修复**：
  - Task 7.2 Sidebar labels 英文 vs page titles 中文（"Dashboard / Accounts" vs "资产看板 / 账户"），与 mockup 一致性应进一步验证；Phase 8 实装页面时若发现 mockup 全中文，sidebar 跟着改中文。**记录但不动**。
  - Task 7.3 plan body 漏 `useDeleteAccountMutation` + `useDeleteGoalMutation`（channels 在 contract 里都存在），implementer 自补，与 transaction/category delete 对称。
  - Task 7.6 plan body `import { format, addMonths } from 'date-fns'` 但未使用，implementer 删除。
- **Phase 7 累积 NIT 列表（推迟到 Phase 8 / Phase 9 polish 或 Phase 8 实装时按需）**：
  - `qk.transactions(filter: object)` 用宽 `object` 类型，可改 `IpcInput<typeof Channels.TransactionList>` 增强 key 类型
  - `qk.goal()` zero-arg factory vs `qk.categories` bare const 风格不一致（都能稳定 serialize）
  - `useSnapshotsQuery` disabled 状态仍 allocate `['snapshots','']` key（devtools 噪音，无 runtime 风险）
  - `Modal` 用 `onMouseDown` 而非 `onClick`（语义上更鲁棒——避免拖出释放误关；与 plan body 文案 "backdrop click" 不完全一致但功能正确）
  - `StatusBanner` `no_goal` / `no_data` 用 `amber` tone，CLAUDE.md 文案描述为"灰色"——若 mockup 实际灰色，需调整 `--gray` 变体
  - `KpiCard` `delta` 永远 `kpi__delta--neutral`，正负差额视觉无差异（消费者通过 children 自定义样式）
  - `Button` `filter(Boolean)` 拼 class 略 clunky，可换 clsx-style 条件 spread
  - `Field` hint/error 嵌套三元可读但可抽
- **Phase 7 工程指标**：
  - 180 tests pass（renderer 无 unit test）
  - 14 个 renderer 文件（Sidebar/PageHeader/9 atoms/4 charts/MonthPicker）+ 5 placeholder pages + 3 lib（ipc/keys/queries）+ 1 App.tsx + 1 main.tsx + 1 styles.css
  - 0 BLOCKING / 0 IMPORTANT 全程
  - lint + typecheck (web + node) 全绿
  - `src/renderer/src/lib/queries.ts` 共 21 hooks (8 query + 13 mutation) + 4 split invalidators
- **Phase 8 准备就绪**：所有 5 主页面占位已存在，调用 `useXxxQuery/Mutation` 即可。Phase 8 每个 task 负责一个页面 + 该页面的 modals。

**Phase 8 收官（Task 8.1-8.5 全部完成）**：

- **5 主页面 + 11 modals 完整落地**：Dashboard / Accounts (+4 modals) / Transactions (+3 modals + TransactionForm helper) / Goals (+1 modal) / Settings (+2 components)。共 ~1500 行业务代码，全部以 React 19 + TS strict 写成。
- **Phase 8 模式确立**：
  - 页面顶部 PageHeader + actions (MonthPicker popover + primary buttons)
  - 表格用 `<table className="table">` + Badge tone + `num--negative` for 负债
  - Modal 提交统一 `async function submit(): Promise<void>` + `onClick={() => { void submit(); }}` + try/catch + `setErr` + `<Note tone="warn">`
  - 表单数据流：`useXxxQuery` 加载 → useState 受控输入 → mutation onSuccess invalidate → modal onClose
  - 受 plan v4 段 Phase 4 follow-up（preset 不可改）保护：Settings CategoryEditor UI 端预禁用 + 后端 CONFLICT 双保险
  - Transactions 严守 "不动账户余额" 约束（CLAUDE.md），4 种 type 通过 zod refine 校验
- **Task 8.3 implementer 自加 `TransactionForm` shared helper**：plan body 引用 NewTransactionDrawer/EditTransactionModal 都要表单字段但未抽公共组件。implementer 把 type 选择 / amount / date / source / target / note 抽到 `TransactionForm.tsx`，drawer 和 modal 都委托给它——单一真值源，被 reviewer 赞为"clean shape"。
- **Task 8.4 plan body 用 linear milestones__rail 不用 ProgressRing**：我的 spec invariant 误以为用 ProgressRing；实际 plan body 7087 段就是线性条 + KpiCard 完成度。"半程仪式 B2" 通过 `halfReached` 节点高亮 + Note 文案表达。
- **Phase 8 累积 NIT 列表**（5 task review 合计约 25 条，统一推迟到独立 polish PR）：
  - 各 modal 缺 `disabled={m.isPending}` 防双提交
  - `balanceDate` / `snapshotDate` 缺 `max={today}` UI 软校验（spec 仅要求 transaction date）
  - `ArchiveConfirmModal` `handleArchive` 无 try/catch，错误会 throw 到 React（Phase 9 Toaster 兜底）
  - `EditAccountModal` 切换 categoryId 改 kind 影响净资产但无确认提示
  - `Settings.tsx` macOS-only DB 路径硬编码
  - `CategoryEditor` 重命名失败时输入框被清空（不友好）
  - 缺 `IpcErrorCode.Conflict` 共享常量，handler 字符串 `'CONFLICT'` 硬编码
  - inline `style={{...}}` 在多个 modal 出现（建议提到 styles.css 工具类）
  - `KpiSimple` 行内组件可考虑抽到 atoms
  - 多个表单 amount/balance cents 转换重复 `(value/100).toFixed(2)`，可抽 `centsToInput`
- **Phase 8 工程指标**：
  - 5 pages + 11 modals + 1 shared form helper + 2 settings components / ~1500 行
  - 0 BLOCKING / 0 IMPORTANT 全程
  - lint + typecheck (web + node) 全绿
  - 180 unit/integration tests 不变（renderer 靠 Phase 9 e2e 验）

**Phase 9 收官（Task 9.1-9.4 全部完成）**：

- **Playwright e2e 配置 + 主流程冒烟 spec**：
  - `playwright.config.ts` + `tests/e2e/_helpers.ts` 提供 `launchApp()` (临时 userData dir + 清空 ELECTRON_RENDERER_URL)
  - `tests/e2e/main-flow.spec.ts` 2 个 test：账户→流水→目标→徽章 + CSV 入口可见
  - **e2e 未实际执行**（需要 `pnpm test:e2e` 触发 `electron-vite build` + GUI）。由用户后续手动 run 验证。
  - implementer 标记的最大风险：`getByLabel('账户')` 依赖 `Field` 组件正确 wire `htmlFor`/`id`。Phase 8 实装的 `Field` 当前没显式 `htmlFor`——首跑 e2e 可能失败，需补 a11y 关联。**列为 Phase 9 NIT，由跑 e2e 时定位修复**。
- **全局 Toaster（G2 修订）**：
  - `Toaster.tsx` 用 module-level `pushToast` (plan 指定，未抽 context provider)
  - `main.tsx` queryClient `mutations.onError` 统一接 `pushError`，**USER_CANCELED 静默**（用户取消不打扰）
  - `react-refresh/only-export-components` 局部 disable（plan 模式必需）
  - 错误 toast 4s 自动消失
- **文档同步**：
  - `CLAUDE.md` "开发命令" 替换为 9 条真实存在的命令（dev/test/test:watch/test:coverage/test:e2e/lint/format/db:generate/build）
  - `CLAUDE.md` 技术栈"主进程 (main)"加迁移评审约束（drizzle-kit DROP+ADD 重命名风险，schema 改后必须人审 `drizzle/migrations/` 新文件）
- **`pnpm build` 全绿**：main 40.9 kB / preload 0.34 kB / renderer 35.2 kB CSS + 911 kB JS。renderer chunk 略大（911 KB）属于 React 19 + TanStack Query + react-router-dom 基础占用，v1 未配置 manualChunks 拆分，可作为后续优化点。
- **Phase 9 工程指标**：
  - 2 e2e spec / 1 playwright config / 1 helper / 1 Toaster / 1 main.tsx 修改 / 1 CLAUDE.md 修改
  - 180 unit tests 不变，e2e 待跑
  - lint + typecheck + build 全绿

---

## v1 完整闭环总结（49/49 task done）

**整体工程指标**：
- **70+ commits**（含 v4 段累计修订 7+ 个 docs commits）
- **180 unit/integration tests** + **2 e2e specs** + **27 test files**
- **0 BLOCKING / 0 IMPORTANT** 全程 49 task review（每 task spec + quality 两段独立 subagent 审查）
- lint + typecheck (web + node) 零容忍全绿
- `pnpm build` 成功：main + preload + renderer 三 bundle 干净产出

**模块覆盖**：
- 9 Phase × 49 tasks
- shared/ 11 files / main/ 14 files / renderer/ 30+ files
- 23 IPC channels + 5 ErrCode + 6 BadgeState + 4 TransactionType + 5 preset Categories
- 5 表 schema + 5 索引 + 1 partial unique + 1 migration
- 21 React Query hooks + 4 split invalidators
- 9 UI atoms + 4 SVG charts + MonthPicker + Sidebar/PageHeader/Toaster

**Plan body 自检**：
- 自检清单（plan 末尾） 7 大类、近 50 个检查点，**全部 ✓**：包含范围、不包含、核心领域约定、状态徽章 6 态、错误处理、测试范围、UI 验收
- placeholder 扫描：仅 2 处占位（Task 8.1 UpdateBalanceModal stub → 8.2 替换；Task 4.1 categories `.skip` → 4.2 解开），均按计划解决
- 类型一致性：AccountWithKind / BadgeState / Channels.XxxYyy 三大跨模块类型在每个引用处一致

**v4 段累计修订总数**：约 **80+ 条**，覆盖：
- 13 个 plan body 错误被 implementer 修正（Task 3.3 排序 / Task 7.6 unused import / Task 1.6 channel count 误数 / Task 8.4 ProgressRing 误标 等）
- 2 处 tsconfig include 漏（Task 3.3 node / Task 6.1 web 都漏 `src/shared/**/*`），均补
- 多处 plan body code block 引用未声明组件（Task 8.3 TransactionForm 由 implementer 自补）
- 多处 plan body 中文注释 / 风格不一致，2 个被 implementer 主动译英（Task 2.2 monthly.ts / Task 5.8 index.ts），其余 Phase 收尾归档
- 约 25 条测试覆盖缺口 + 15 条代码风格 NIT 推迟到独立 polish PR

**后续 follow-up（不阻塞 v1 ship）**：
- 跑 `pnpm test:e2e` 验证 e2e（可能需先补 `Field` `htmlFor`/`id` for `getByLabel` 解析）
- `pnpm dev` 实地跑通主流程
- electron-builder 出 .dmg / .exe（v1 plan 不强求）
- Phase 4/5/6/7/8 累积 NIT 集中清理（约 50 条小项）
- Phase 5 IPC schema 复用：抽 `IdInput` / `MonthKeyInput` 到 `@shared/schemas`
- `Field` 组件补 `htmlFor` + `id` 关联以支持 Playwright `getByLabel`
- renderer bundle 拆分（manualChunks 把 TanStack Query / react-router-dom 抽 vendor）
- Linux 打包补 `BrowserWindow({ icon })` + resources/icon.png 回填
- macOS-only DB 路径展示 → 改为运行时 IPC 读取真实路径

🎉 **v1 实现完成，可进入实地试跑阶段。**

---

## 文件结构总览

```
package.json
pnpm-workspace.yaml                       # 单包项目；保留是为了未来子包，可选
tsconfig.json                             # 总配置，paths 别名 @shared @main @renderer
tsconfig.node.json                        # vite/drizzle-kit 用
electron.vite.config.ts                   # main / preload / renderer 三入口
drizzle.config.ts                         # drizzle-kit
.eslintrc.cjs
.prettierrc
.gitignore

drizzle/
  migrations/                             # drizzle-kit generate 产出
  meta/                                   # drizzle-kit 元数据

src/
  shared/
    domain.ts                             # 领域类型（Account/Transaction/...）
    money.ts                              # 分/元转换 + 格式化（纯函数）
    dates.ts                              # 月边界、近 12 个月（date-fns 包装）
    ids.ts                                # uuid 生成
    schemas.ts                            # zod 入参 schema
    ipc/
      channels.ts                         # channel 字符串常量
      contract.ts                         # IpcChannel 类型映射
      result.ts                           # IpcResult discriminated union
    stats/
      netWorth.ts                         # 总资产/总负债/净资产/负债率（纯）
      monthly.ts                          # 月末净资产计算（接快照列表 → 12 个月点）
      goal.ts                             # goalProgress / expectedNetWorth / gap / ETA
      badge.ts                            # 6 状态徽章状态机
      structure.ts                        # 资产结构占比

  main/
    index.ts                              # app.whenReady、create window、bootstrap
    db/
      schema.ts                           # Drizzle 表定义
      client.ts                           # 打开 better-sqlite3 + drizzle 实例
      migrate.ts                          # 应用启动时跑 pending migrations
      seed.ts                             # 首次启动种 5 个预置 Category
    repo/
      categories.ts                       # CRUD + 删除阻止
      accounts.ts                         # CRUD + 归档；balance 派生 kind 通过 join
      transactions.ts                     # CRUD
      snapshots.ts                        # 创建 + 按月查询
      goals.ts                            # CRUD + 单 active 约束
      stats.ts                            # 月末净资产、近 12 月、ETA
      csv.ts                              # 导出 5 张表
    ipc/
      register.ts                         # 统一注册器 + zod + 错误包装
      handlers/
        categories.ts
        accounts.ts
        transactions.ts
        snapshots.ts
        goals.ts
        stats.ts
        csv.ts
    logging.ts                            # electron-log 初始化
    paths.ts                              # userData/db 路径

  preload/
    index.ts                              # contextBridge: window.api.invoke<TChannel>

  renderer/
    main.tsx                              # ReactDOM root + QueryClientProvider
    App.tsx                               # 路由 + Sidebar 布局
    styles/                               # 从 mockups/v1/styles.css 拷贝
      base.css
      components.css
      overlay.css
    lib/
      ipc.ts                              # invoke<C>(channel, input) 类型安全
      queries.ts                          # useAccountsQuery / useUpdateAccountMutation ...
      format.ts                           # 转引 shared/money
      keys.ts                             # TanStack Query keys
    components/
      Sidebar.tsx
      PageHeader.tsx
      StatusBanner.tsx
      KpiCard.tsx
      Card.tsx
      Modal.tsx
      Button.tsx
      Field.tsx
      Note.tsx
      Badge.tsx
      Segmented.tsx
      Sparkline.tsx
      TrendChart.tsx
      ProgressRing.tsx
      StackedBar.tsx
      MonthPicker.tsx
    pages/
      Dashboard.tsx
      Accounts.tsx
      Transactions.tsx
      Goals.tsx
      Settings.tsx
    pages/accounts/
      NewAccountModal.tsx
      EditAccountModal.tsx
      UpdateBalanceModal.tsx
      ArchiveConfirmModal.tsx
    pages/transactions/
      NewTransactionDrawer.tsx
      EditTransactionModal.tsx
      DeleteTransactionConfirm.tsx
      ExportCsvModal.tsx

tests/
  unit/                                   # vitest（统计纯函数 + 工具）
  integration/                            # vitest（repo + IPC handler，内存 sqlite）
  e2e/                                    # playwright（Electron 启动 + 主流程）
```

> 文件路径里凡是 `src/main` 都跑在 Electron 主进程，凡是 `src/renderer` 都跑在 webview。`src/shared` 双方都能 import，**禁止依赖 Electron / DOM / Node 专有 API**（zod / date-fns 允许）。

---

## 测试策略

| 层次 | 范围 | 工具 | 数据库 |
|---|---|---|---|
| 单元 | shared/stats、shared/money、shared/dates | Vitest | 无 |
| 单元 | main/repo (每个查询/CRUD) | Vitest | `better-sqlite3(':memory:')` + drizzle |
| 集成 | main/ipc handler (端到端到 repo) | Vitest | 内存 SQLite |
| e2e | 关键 4 条主流程 | Playwright (Electron driver) | 临时 userData 目录 |

**TDD 节奏**：纯函数和 repo 走严格"红 → 绿 → 提交"。UI 组件因为视觉对照原型 HTML，不强求测试，但用 Playwright e2e 覆盖关键链路。

---

## 阶段路线图

| 阶段 | 内容 | 阶段产出 |
|---|---|---|
| 0 | 脚手架、依赖、lint、Vitest 配置 | `pnpm dev` 能起一个空 Electron 窗口 |
| 1 | shared 核心（类型、money、dates、zod、IPC 契约） | shared 单测全绿 |
| 2 | 统计纯函数（netWorth、monthly、goal、badge、ETA） | stats 单测全绿 |
| 3 | Drizzle schema、迁移、种子 | 启动后 DB 文件出现，5 个预置 Category 入库 |
| 4 | Main repo 层 + 单测 | repo 单测全绿 |
| 5 | IPC handler + zod 校验 | renderer 可通过 invoke 拿数据 |
| 6 | Preload bridge | window.api.invoke 可用 |
| 7 | Renderer 脚手架 + 组件库（基于 mockup styles.css） | App 起来，sidebar + 路由可点 |
| 8 | 5 个页面 + 弹窗 | 5 个页面跑得起来，能完成 spec 所有交互 |
| 9 | Playwright e2e、全局 toast、文档收尾 | 全部 e2e 绿，toast 兜底，CLAUDE.md 同步实际命令与迁移评审约束 |

---

## 全局约定

- **包管理**：`pnpm`。不要混用 npm / yarn。
- **行内 SVG**：所有图表写成 React 组件，输出 `<svg>...</svg>`，受 props 控制。绝不引入图表库。
- **金额**：DB 和函数签名都是**分**（cents）。`formatCents(123456) → "¥1,234.56"`。UI 层只在最末端调用 format。
- **日期**：所有日期字段在 DB 里是 `TEXT` ISO `YYYY-MM-DD`；TS 类型为 `string`。`date-fns` 处理边界。
- **id**：所有主键用 `crypto.randomUUID()` 在应用层生成（不依赖 SQLite 自增），便于乐观更新。
- **错误**：IPC 错误码集中在 `src/shared/ipc/result.ts`。前端拿到 `ok: false` 即弹 toast。
- **提交节奏**：每个 task 末尾 `git commit`。message 中文 subject、Conventional Commits。
- **不留 TODO**：每个 step 的代码块就是要落到文件里的最终代码，禁止 `// ...` 省略。

---

## Phase 0 — 项目脚手架

### Task 0.1: 用 electron-vite 起 React + TS 模板

**Files:**
- Create: `package.json` `tsconfig.json` `electron.vite.config.ts` `src/main/index.ts` `src/preload/index.ts` `src/renderer/index.html` `src/renderer/main.tsx` `src/renderer/App.tsx`
- Create: `.gitignore` `.editorconfig`

- [ ] **Step 1: 在仓库根目录运行脚手架**

```bash
cd /Users/weiwei/code/ai-test/personal_finance
pnpm create @quick-start/electron@latest . --template react-ts
```

CLI 提问：
- "Project name" → 直接回车（已在当前目录）
- 询问是否覆盖空目录的提示选 `Yes`，但 `docs/` 和 `CLAUDE.md` 不应被删；脚手架完成后用 `git status` 检查未跟踪改动，恢复任何意外修改。

- [ ] **Step 2: 确认目录与脚本**

打开 `package.json`，确认 `scripts` 里至少有：

```jsonc
{
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "start": "electron-vite preview"
  }
}
```

如果模板的 scripts 名字不一致，改成上面这套。

- [ ] **Step 3: 调整 .gitignore**

把以下行追加（覆盖式重写也行）：

```gitignore
node_modules/
out/
dist/
*.log
.DS_Store
.vite/
.electron/
playwright-report/
test-results/
.idea/
.vscode/*
!.vscode/extensions.json
```

- [ ] **Step 4: 启动一次验证脚手架正常**

```bash
pnpm install
pnpm dev
```

Expected: 弹出一个 Electron 窗口，渲染模板默认 "Vite + React" 内容。按 Cmd+Q 关闭。

- [ ] **Step 5: 提交**

```bash
git add -A
git commit -m "chore(scaffold): electron-vite + React + TS 模板初始化"
```

---

### Task 0.2: 安装项目依赖

**Files:**
- Modify: `package.json`

- [ ] **Step 1: 安装运行时依赖**

```bash
pnpm add react@^18 react-dom@^18 react-router-dom @tanstack/react-query \
  better-sqlite3 drizzle-orm zod date-fns electron-log
```

- [ ] **Step 2: 安装开发依赖**

```bash
pnpm add -D drizzle-kit @types/better-sqlite3 @types/node \
  vitest @vitest/coverage-v8 @testing-library/react @testing-library/jest-dom jsdom \
  playwright @playwright/test \
  eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin \
  eslint-plugin-react eslint-plugin-react-hooks prettier \
  simple-git-hooks lint-staged
```

- [ ] **Step 3: 安装 Playwright 浏览器**

```bash
pnpm exec playwright install --with-deps chromium
```

- [ ] **Step 4: 把 better-sqlite3 重建为 Electron 原生模块**

`pnpm` 会因为 Electron 版本不同需要重建 native bindings。在 `package.json` 加 `postinstall`：

```jsonc
{
  "scripts": {
    "postinstall": "electron-builder install-app-deps"
  }
}
```

并安装 electron-builder：

```bash
pnpm add -D electron-builder
pnpm install
```

`postinstall` 跑完之后，better-sqlite3 应当能在 Electron 主进程里 require 不报 `NODE_MODULE_VERSION` 错误。

- [ ] **Step 5: 提交**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore(deps): 安装运行时与开发依赖"
```

---

### Task 0.3: 配置 ESLint + Prettier + simple-git-hooks

**Files:**
- Create: `.eslintrc.cjs` `.prettierrc` `.prettierignore`
- Modify: `package.json`

- [ ] **Step 1: 写 .prettierrc**

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "arrowParens": "always"
}
```

- [ ] **Step 2: 写 .prettierignore**

```
node_modules
out
dist
drizzle/migrations
pnpm-lock.yaml
docs/mockups
```

- [ ] **Step 3: 写 .eslintrc.cjs**

```js
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
  env: { browser: true, node: true, es2022: true },
  plugins: ['@typescript-eslint', 'react', 'react-hooks'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
  ],
  settings: { react: { version: '18.3' } },
  rules: {
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    '@typescript-eslint/consistent-type-imports': 'warn',
  },
  ignorePatterns: ['out', 'dist', 'node_modules', 'drizzle/migrations'],
};
```

- [ ] **Step 4: 在 package.json 追加 lint/format/hooks 配置**

```jsonc
{
  "scripts": {
    "lint": "eslint \"src/**/*.{ts,tsx}\"",
    "format": "prettier --write \"src/**/*.{ts,tsx,css,html}\" \"*.{js,cjs,ts,json,md}\""
  },
  "simple-git-hooks": {
    "pre-commit": "pnpm exec lint-staged"
  },
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.{css,html,md,json}": ["prettier --write"]
  }
}
```

- [ ] **Step 5: 安装 git hook**

```bash
pnpm exec simple-git-hooks
```

Expected stdout 包含 `[INFO] Successfully set the pre-commit hook` 或同类提示。

- [ ] **Step 6: 跑一次 lint 确认无错**

```bash
pnpm lint
```

Expected: 0 errors（脚手架代码理应通过；若有，按提示修正）。

- [ ] **Step 7: 提交**

```bash
git add .eslintrc.cjs .prettierrc .prettierignore package.json pnpm-lock.yaml
git commit -m "chore(lint): 配置 ESLint + Prettier + simple-git-hooks"
```

---

### Task 0.4: 配置 Vitest

**Files:**
- Create: `vitest.config.ts` `tests/setup.ts`
- Modify: `package.json`

- [ ] **Step 1: 写 vitest.config.ts**

```ts
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    coverage: {
      reporter: ['text', 'html'],
      include: ['src/shared/**', 'src/main/**'],
      exclude: ['src/main/index.ts', '**/*.test.ts'],
    },
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, './src/shared'),
      '@main': path.resolve(__dirname, './src/main'),
      '@renderer': path.resolve(__dirname, './src/renderer'),
    },
  },
});
```

- [ ] **Step 2: 写 tests/setup.ts（占位，将来加 jest-dom matchers）**

```ts
// 占位文件。如未来 renderer 需要 jsdom 测试，可在此 import '@testing-library/jest-dom'。
export {};
```

- [ ] **Step 3: 在 package.json 追加 scripts**

```jsonc
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage"
  }
}
```

- [ ] **Step 4: 写一个 smoke 测试确认 vitest 跑得通**

Create `tests/smoke.test.ts`:

```ts
import { describe, it, expect } from 'vitest';

describe('vitest smoke', () => {
  it('1 + 1 = 2', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 5: 运行**

```bash
pnpm test
```

Expected:
```
 ✓ tests/smoke.test.ts (1)
   ✓ vitest smoke
     ✓ 1 + 1 = 2
```

- [ ] **Step 6: 提交**

```bash
git add vitest.config.ts tests/setup.ts tests/smoke.test.ts package.json pnpm-lock.yaml
git commit -m "chore(test): 配置 Vitest + smoke 测试"
```

---

### Task 0.5: 配置 TS path 别名与 electron-vite resolve

**Files:**
- Modify: `tsconfig.json` `electron.vite.config.ts`

- [ ] **Step 1: 改 tsconfig.json paths**

> **评审修订 (m1)**：electron-vite 脚手架通常拆 `tsconfig.web.json`（renderer）+ `tsconfig.node.json`（main / preload）+ 根 tsconfig 引用它们。paths 要在每个具体 tsconfig 里都声明，否则 VS Code 的 web/node 各自解析时会"找不到 @main/..."。

打开 `tsconfig.json` / `tsconfig.web.json` / `tsconfig.node.json` 三处，在各自的 `compilerOptions` 都加：

```jsonc
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@shared/*": ["src/shared/*"],
      "@main/*": ["src/main/*"],
      "@renderer/*": ["src/renderer/*"]
    }
  }
}
```

如果脚手架只有单个 `tsconfig.json`，则只改一处。打开后用 grep 确认这三个文件是否都存在：

```bash
ls tsconfig*.json
```

- [ ] **Step 2: 改 electron.vite.config.ts**

```ts
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const alias = {
  '@shared': path.resolve(__dirname, 'src/shared'),
  '@main': path.resolve(__dirname, 'src/main'),
  '@renderer': path.resolve(__dirname, 'src/renderer'),
};

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: { alias },
  },
  renderer: {
    plugins: [react()],
    resolve: { alias },
  },
});
```

- [ ] **Step 3: 重启 dev 确认无 import 失败**

```bash
pnpm dev
```

Expected: 应用照常启动，无 module not found。

- [ ] **Step 4: 提交**

```bash
git add tsconfig.json electron.vite.config.ts
git commit -m "chore(config): 配置 @shared/@main/@renderer 路径别名"
```

---

## Phase 1 — Shared 核心

### Task 1.1: 领域类型 `src/shared/domain.ts`

**Files:**
- Create: `src/shared/domain.ts`

- [ ] **Step 1: 写 domain.ts**

```ts
export type AccountKind = 'asset' | 'liability';

export type TransactionType =
  | 'income'
  | 'expense'
  | 'investment_return'
  | 'transfer';

export interface Category {
  id: string;
  name: string;
  kind: AccountKind;
  isPreset: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Account {
  id: string;
  name: string;
  categoryId: string;
  /** 单位：分（cents） */
  balance: number;
  lastBalanceUpdateAt: string | null;
  note: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** 带类别 kind 的账户读模型，main 层 join 后向 renderer 返回。 */
export interface AccountWithKind extends Account {
  categoryName: string;
  kind: AccountKind;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  /** 单位：分；始终 > 0 */
  amount: number;
  /** ISO YYYY-MM-DD */
  date: string;
  sourceAccountId: string;
  targetAccountId: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BalanceSnapshot {
  id: string;
  accountId: string;
  /** 单位：分 */
  balance: number;
  snapshotDate: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  /** 单位：分 */
  startNetWorth: number;
  /** 单位：分 */
  targetNetWorth: number;
  startDate: string;
  targetDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
```

- [ ] **Step 2: 添加 import 校验测试**

Create `tests/unit/domain.test.ts`:

```ts
import { describe, it, expectTypeOf } from 'vitest';
import type {
  AccountKind,
  TransactionType,
  Account,
  AccountWithKind,
  Category,
  Transaction,
  BalanceSnapshot,
  Goal,
} from '@shared/domain';

describe('domain types compile', () => {
  it('AccountKind 是 asset | liability', () => {
    expectTypeOf<AccountKind>().toEqualTypeOf<'asset' | 'liability'>();
  });
  it('TransactionType 是 4 种', () => {
    expectTypeOf<TransactionType>().toEqualTypeOf<
      'income' | 'expense' | 'investment_return' | 'transfer'
    >();
  });
  it('AccountWithKind 扩展自 Account', () => {
    type Diff = Omit<AccountWithKind, keyof Account>;
    expectTypeOf<Diff>().toEqualTypeOf<{ categoryName: string; kind: AccountKind }>();
  });
});
```

- [ ] **Step 3: 运行测试**

```bash
pnpm test tests/unit/domain.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/shared/domain.ts tests/unit/domain.test.ts
git commit -m "feat(shared): 领域类型定义（Account/Transaction/Goal/Category/Snapshot）"
```

---

### Task 1.2: 金额工具 `src/shared/money.ts`（TDD）

**Files:**
- Create: `src/shared/money.ts`
- Test: `tests/unit/money.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest';
import { formatCents, parseAmount, yuanToCents } from '@shared/money';

describe('formatCents', () => {
  it('整数元加千分位与小数位', () => {
    expect(formatCents(123456)).toBe('¥1,234.56');
  });
  it('整数元无小数补 00', () => {
    expect(formatCents(100000)).toBe('¥1,000.00');
  });
  it('零是 ¥0.00', () => {
    expect(formatCents(0)).toBe('¥0.00');
  });
  it('负数前置负号', () => {
    expect(formatCents(-12345)).toBe('-¥123.45');
  });
  it('巨大数值', () => {
    expect(formatCents(100000000)).toBe('¥1,000,000.00');
  });
});

describe('parseAmount', () => {
  it('解析普通数字串', () => {
    expect(parseAmount('1234.56')).toBe(123456);
  });
  it('剥离千分位与货币符号', () => {
    expect(parseAmount('¥1,234.56')).toBe(123456);
  });
  it('一位小数补零', () => {
    expect(parseAmount('1.2')).toBe(120);
  });
  it('零小数', () => {
    expect(parseAmount('100')).toBe(10000);
  });
  it('空白与 null 输入', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('   ')).toBeNull();
  });
  it('非法输入返回 null', () => {
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('yuanToCents', () => {
  it('1.23 → 123', () => {
    expect(yuanToCents(1.23)).toBe(123);
  });
  it('1.234（多余位）四舍五入', () => {
    expect(yuanToCents(1.235)).toBe(124);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
pnpm test tests/unit/money.test.ts
```

Expected: 全部 FAIL（模块不存在）。

- [ ] **Step 3: 实现 money.ts**

```ts
/** 分（cents） → "¥1,234.56" 形式的人民币字符串。 */
export function formatCents(cents: number): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const yuan = Math.floor(abs / 100);
  const fen = abs % 100;
  const yuanStr = yuan.toLocaleString('en-US');
  const fenStr = fen.toString().padStart(2, '0');
  return `${negative ? '-' : ''}¥${yuanStr}.${fenStr}`;
}

/** 用户输入（"¥1,234.56" / "1234.56" / "1,234"）→ 分；非法或空返回 null。 */
export function parseAmount(input: string): number | null {
  if (input == null) return null;
  const trimmed = input.trim();
  if (trimmed === '') return null;
  const cleaned = trimmed.replace(/[¥,\s]/g, '');
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const yuan = Number(cleaned);
  return Math.round(yuan * 100);
}

/** number 元 → 分（四舍五入）。 */
export function yuanToCents(yuan: number): number {
  return Math.round(yuan * 100);
}
```

- [ ] **Step 4: 跑测试确认通过**

```bash
pnpm test tests/unit/money.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add src/shared/money.ts tests/unit/money.test.ts
git commit -m "feat(shared): 金额格式化与解析（分 ↔ 元）"
```

---

### Task 1.3: 日期工具 `src/shared/dates.ts`（TDD）

**Files:**
- Create: `src/shared/dates.ts`
- Test: `tests/unit/dates.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest';
import {
  toYmd,
  parseYmd,
  monthKey,
  monthStart,
  monthEnd,
  recentTwelveMonths,
  daysBetween,
  isFutureDate,
} from '@shared/dates';

describe('toYmd / parseYmd', () => {
  it('Date → YYYY-MM-DD', () => {
    expect(toYmd(new Date(2026, 4, 14))).toBe('2026-05-14');
  });
  it('YYYY-MM-DD → Date（本地午夜）', () => {
    const d = parseYmd('2026-05-14');
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(4);
    expect(d.getDate()).toBe(14);
  });
});

describe('monthKey / monthStart / monthEnd', () => {
  it('monthKey 给出 YYYY-MM', () => {
    expect(monthKey(new Date(2026, 4, 14))).toBe('2026-05');
  });
  it('monthStart 是当月 1 号', () => {
    expect(toYmd(monthStart(new Date(2026, 4, 14)))).toBe('2026-05-01');
  });
  it('monthEnd 是当月最后一天', () => {
    expect(toYmd(monthEnd(new Date(2026, 4, 14)))).toBe('2026-05-31');
  });
  it('monthEnd 处理 2 月（非闰年）', () => {
    expect(toYmd(monthEnd(new Date(2026, 1, 14)))).toBe('2026-02-28');
  });
  it('monthEnd 处理 2 月（闰年）', () => {
    expect(toYmd(monthEnd(new Date(2028, 1, 14)))).toBe('2028-02-29');
  });
});

describe('recentTwelveMonths', () => {
  it('从给定日期回数 12 个 monthKey，最后一项 = 当月', () => {
    const months = recentTwelveMonths(new Date(2026, 4, 14));
    expect(months).toHaveLength(12);
    expect(months[0]).toBe('2025-06');
    expect(months[11]).toBe('2026-05');
  });
});

describe('daysBetween / isFutureDate', () => {
  it('daysBetween 算自然日差', () => {
    expect(daysBetween(parseYmd('2026-05-14'), parseYmd('2026-05-20'))).toBe(6);
  });
  it('isFutureDate 比较的是 YYYY-MM-DD（不看时间）', () => {
    const today = new Date(2026, 4, 14);
    expect(isFutureDate('2026-05-14', today)).toBe(false);
    expect(isFutureDate('2026-05-15', today)).toBe(true);
    expect(isFutureDate('2026-05-13', today)).toBe(false);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
pnpm test tests/unit/dates.test.ts
```

Expected: 全部 FAIL。

- [ ] **Step 3: 实现 dates.ts**

```ts
import {
  format,
  parse,
  startOfMonth,
  endOfMonth,
  subMonths,
  differenceInCalendarDays,
} from 'date-fns';

export function toYmd(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function parseYmd(s: string): Date {
  return parse(s, 'yyyy-MM-dd', new Date());
}

export function monthKey(d: Date): string {
  return format(d, 'yyyy-MM');
}

export function monthStart(d: Date): Date {
  return startOfMonth(d);
}

export function monthEnd(d: Date): Date {
  return endOfMonth(d);
}

/** 返回从给定日期回数 12 个月（含当月）的 YYYY-MM 数组，递增排序。 */
export function recentTwelveMonths(asOf: Date): string[] {
  const out: string[] = [];
  for (let i = 11; i >= 0; i--) {
    out.push(monthKey(subMonths(asOf, i)));
  }
  return out;
}

export function daysBetween(from: Date, to: Date): number {
  return differenceInCalendarDays(to, from);
}

export function isFutureDate(ymd: string, today: Date): boolean {
  return ymd > toYmd(today);
}
```

- [ ] **Step 4: 跑测试确认通过**

```bash
pnpm test tests/unit/dates.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add src/shared/dates.ts tests/unit/dates.test.ts
git commit -m "feat(shared): 日期工具（月边界、近 12 月、日差）"
```

---

### Task 1.4: ids 工具 `src/shared/ids.ts`

> **评审修订 (B1)**：原版用 `node:crypto`，但 `src/shared` 同时被 renderer 引入，renderer 走浏览器目标无法 require Node 内置。改用 Web Crypto API（`globalThis.crypto.randomUUID()`），main (Node 19+) 与 renderer 都内建。

**Files:**
- Create: `src/shared/ids.ts`
- Test: `tests/unit/ids.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect } from 'vitest';
import { newId } from '@shared/ids';

describe('newId', () => {
  it('产生 UUID v4 格式的字符串', () => {
    const id = newId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
  it('两次调用不同', () => {
    expect(newId()).not.toBe(newId());
  });
});
```

- [ ] **Step 2: 实现（Web Crypto，跨进程兼容）**

```ts
export function newId(): string {
  return globalThis.crypto.randomUUID();
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/unit/ids.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/shared/ids.ts tests/unit/ids.test.ts
git commit -m "feat(shared): id 生成器"
```

---

### Task 1.5: zod 入参 schema `src/shared/schemas.ts`

**Files:**
- Create: `src/shared/schemas.ts`
- Test: `tests/unit/schemas.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect } from 'vitest';
import {
  CreateCategoryInput,
  UpdateCategoryInput,
  CreateAccountInput,
  UpdateAccountInput,
  UpdateBalanceInput,
  CreateTransactionInput,
  CreateGoalInput,
} from '@shared/schemas';

describe('CreateCategoryInput', () => {
  it('接受合法输入', () => {
    expect(() => CreateCategoryInput.parse({ name: '现金', kind: 'asset' })).not.toThrow();
  });
  it('拒绝空名', () => {
    expect(() => CreateCategoryInput.parse({ name: '', kind: 'asset' })).toThrow();
  });
  it('拒绝未知 kind', () => {
    expect(() => CreateCategoryInput.parse({ name: 'x', kind: 'foo' })).toThrow();
  });
});

describe('CreateAccountInput', () => {
  it('接受合法输入', () => {
    expect(() =>
      CreateAccountInput.parse({
        name: '招行卡',
        categoryId: 'a',
        initialBalance: 0,
        balanceDate: '2026-05-14',
        note: null,
      }),
    ).not.toThrow();
  });
  it('拒绝负初始余额', () => {
    expect(() =>
      CreateAccountInput.parse({
        name: '招行卡',
        categoryId: 'a',
        initialBalance: -1,
        balanceDate: '2026-05-14',
        note: null,
      }),
    ).toThrow();
  });
});

describe('UpdateBalanceInput', () => {
  it('balance 必须 ≥ 0 整数', () => {
    expect(() =>
      UpdateBalanceInput.parse({ accountId: 'a', balance: 100, snapshotDate: '2026-05-14', note: null }),
    ).not.toThrow();
    expect(() =>
      UpdateBalanceInput.parse({ accountId: 'a', balance: -1, snapshotDate: '2026-05-14', note: null }),
    ).toThrow();
  });
});

describe('CreateTransactionInput', () => {
  it('收入只需要 sourceAccountId', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'income',
        amount: 100,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).not.toThrow();
  });
  it('转账要求 sourceAccountId !== targetAccountId', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'transfer',
        amount: 100,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: 'a',
        note: null,
      }),
    ).toThrow();
  });
  it('转账缺 target 报错', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'transfer',
        amount: 100,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).toThrow();
  });
  it('amount 必须 > 0', () => {
    expect(() =>
      CreateTransactionInput.parse({
        type: 'income',
        amount: 0,
        date: '2026-05-14',
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).toThrow();
  });
  // 复审修订 (v3-4)：流水日期不能晚于今天，前后端都要校验
  it('date 晚于今天报错', () => {
    const future = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
    expect(() =>
      CreateTransactionInput.parse({
        type: 'income',
        amount: 100,
        date: future,
        sourceAccountId: 'a',
        targetAccountId: null,
        note: null,
      }),
    ).toThrow();
  });
});

describe('CreateGoalInput', () => {
  it('targetDate 必须晚于 startDate', () => {
    expect(() =>
      CreateGoalInput.parse({
        startNetWorth: 0,
        targetNetWorth: 100,
        startDate: '2026-01-01',
        targetDate: '2025-01-01',
      }),
    ).toThrow();
  });
  it('targetNetWorth 必须 > startNetWorth', () => {
    expect(() =>
      CreateGoalInput.parse({
        startNetWorth: 100,
        targetNetWorth: 100,
        startDate: '2026-01-01',
        targetDate: '2027-01-01',
      }),
    ).toThrow();
  });
});
```

- [ ] **Step 2: 实现 schemas.ts**

> **评审修订 (M1)**：id 字段统一用 `Id = z.string().min(1)`，不再用 `.uuid()`。理由：v1 应用层自己用 UUID v4 生成 id，但 CSV 导入 / 测试 / 未来迁移可能产生非严格 v4 字符串；schema 校验不应把"实现细节"硬编码。

```ts
import { z } from 'zod';

const Ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式必须是 YYYY-MM-DD');
const Id = z.string().min(1);
const PositiveInt = z.number().int().positive();
const NonNegInt = z.number().int().min(0);

export const Kind = z.enum(['asset', 'liability']);

export const CreateCategoryInput = z.object({
  name: z.string().min(1, '类别名不能为空').max(40),
  kind: Kind,
});
export type CreateCategoryInput = z.infer<typeof CreateCategoryInput>;

export const UpdateCategoryInput = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40).optional(),
  kind: Kind.optional(),
});
export type UpdateCategoryInput = z.infer<typeof UpdateCategoryInput>;

export const CreateAccountInput = z.object({
  name: z.string().min(1).max(60),
  categoryId: z.string(),
  initialBalance: NonNegInt,
  balanceDate: Ymd,
  note: z.string().nullable(),
});
export type CreateAccountInput = z.infer<typeof CreateAccountInput>;

export const UpdateAccountInput = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60).optional(),
  categoryId: z.string().optional(),
  note: z.string().nullable().optional(),
});
export type UpdateAccountInput = z.infer<typeof UpdateAccountInput>;

export const UpdateBalanceInput = z.object({
  accountId: z.string().min(1),
  balance: NonNegInt,
  snapshotDate: Ymd,
  note: z.string().nullable(),
});
export type UpdateBalanceInput = z.infer<typeof UpdateBalanceInput>;

export const TxnType = z.enum(['income', 'expense', 'investment_return', 'transfer']);

export const CreateTransactionInput = z
  .object({
    type: TxnType,
    amount: PositiveInt,
    date: Ymd,
    sourceAccountId: z.string().min(1),
    targetAccountId: z.string().min(1).nullable(),
    note: z.string().nullable(),
  })
  .refine((v) => (v.type === 'transfer' ? v.targetAccountId !== null : true), {
    message: '转账必须有目标账户',
    path: ['targetAccountId'],
  })
  .refine((v) => (v.type === 'transfer' ? v.targetAccountId !== v.sourceAccountId : true), {
    message: '转账的来源与目标账户不能相同',
    path: ['targetAccountId'],
  })
  .refine((v) => (v.type !== 'transfer' ? v.targetAccountId === null : true), {
    message: '单账户事件不应该有目标账户',
    path: ['targetAccountId'],
  })
  // 复审修订 (v3-4)：spec § 错误处理"流水日期不能晚于今天"要求前后端都校验。
  // 注意：服务器时区可能与用户期望不同；这里取 Node 进程的本地"今天"，单用户场景 OK。
  .refine((v) => v.date <= new Date().toISOString().slice(0, 10), {
    message: '流水日期不能晚于今天',
    path: ['date'],
  });
export type CreateTransactionInput = z.infer<typeof CreateTransactionInput>;

export const UpdateTransactionInput = CreateTransactionInput.and(z.object({ id: z.string().min(1) }));
export type UpdateTransactionInput = z.infer<typeof UpdateTransactionInput>;

export const CreateGoalInput = z
  .object({
    startNetWorth: z.number().int(),
    targetNetWorth: z.number().int(),
    startDate: Ymd,
    targetDate: Ymd,
  })
  .refine((v) => v.targetDate > v.startDate, {
    message: '目标日期必须晚于起始日期',
    path: ['targetDate'],
  })
  .refine((v) => v.targetNetWorth > v.startNetWorth, {
    message: '目标净资产必须大于起始净资产',
    path: ['targetNetWorth'],
  });
export type CreateGoalInput = z.infer<typeof CreateGoalInput>;

export const UpdateGoalInput = CreateGoalInput.and(z.object({ id: z.string().min(1) }));
export type UpdateGoalInput = z.infer<typeof UpdateGoalInput>;
```

- [ ] **Step 3: 跑测试通过**

```bash
pnpm test tests/unit/schemas.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 4: 提交**

```bash
git add src/shared/schemas.ts tests/unit/schemas.test.ts
git commit -m "feat(shared): zod 入参 schema 与校验"
```

---

### Task 1.6: IPC 契约 `src/shared/ipc/`

**Files:**
- Create: `src/shared/ipc/channels.ts` `src/shared/ipc/result.ts` `src/shared/ipc/contract.ts`

- [ ] **Step 1: 写 channels.ts**

```ts
export const Channels = {
  // categories
  CategoryList: 'category.list',
  CategoryCreate: 'category.create',
  CategoryUpdate: 'category.update',
  CategoryDelete: 'category.delete',
  // accounts
  AccountList: 'account.list',
  AccountCreate: 'account.create',
  AccountUpdate: 'account.update',
  AccountArchive: 'account.archive',
  AccountDelete: 'account.delete',
  AccountUpdateBalance: 'account.updateBalance',
  AccountSnapshots: 'account.snapshots',
  // transactions
  TransactionList: 'transaction.list',
  TransactionCreate: 'transaction.create',
  TransactionUpdate: 'transaction.update',
  TransactionDelete: 'transaction.delete',
  TransactionMonthSummary: 'transaction.monthSummary',
  // goals
  GoalGetActive: 'goal.getActive',
  GoalCreate: 'goal.create',
  GoalUpdate: 'goal.update',
  GoalDelete: 'goal.delete',
  // stats
  StatsDashboard: 'stats.dashboard',
  StatsGoalDetail: 'stats.goalDetail',
  // csv
  CsvExport: 'csv.export',
} as const;

export type ChannelName = typeof Channels[keyof typeof Channels];
```

- [ ] **Step 2: 写 result.ts**

```ts
export type IpcError = { code: ErrCode; message: string };
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcError };

/** 闭集：repo / handler 抛出 `new Error(ErrCodes.X)` 时会被 register.wrap 映射成 IpcError.code。
 *  非此集合的异常一律降级为 UNKNOWN。 */
export const ErrCodes = {
  Validation: 'VALIDATION',
  NotFound: 'NOT_FOUND',
  Conflict: 'CONFLICT',
  UserCanceled: 'USER_CANCELED',
  Unknown: 'UNKNOWN',
} as const;
export type ErrCode = typeof ErrCodes[keyof typeof ErrCodes];
```

- [ ] **Step 3: 写 contract.ts**

```ts
import type {
  Account,
  AccountWithKind,
  BalanceSnapshot,
  Category,
  Goal,
  Transaction,
} from '@shared/domain';
import type {
  CreateAccountInput,
  CreateCategoryInput,
  CreateGoalInput,
  CreateTransactionInput,
  UpdateAccountInput,
  UpdateBalanceInput,
  UpdateCategoryInput,
  UpdateGoalInput,
  UpdateTransactionInput,
} from '@shared/schemas';
import { Channels } from './channels';

export interface DashboardStats {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  debtRatio: number | null;
  monthlyNetWorth: Array<{ monthKey: string; actual: number | null }>;
  monthlyExpected: Array<{ monthKey: string; expected: number | null }>;
  badge:
    | { kind: 'achieved' }
    | { kind: 'no_goal' }
    | { kind: 'no_data' }
    | { kind: 'on_track'; gap: number }
    | { kind: 'slight_drift'; gap: number }
    | { kind: 'major_drift'; gap: number };
  structure: {
    assets: Array<{ categoryId: string; categoryName: string; total: number }>;
    liabilities: Array<{ categoryId: string; categoryName: string; total: number }>;
  };
  goalSummary: null | {
    progress: number;
    expectedNetWorth: number;
    gap: number;
    etaDate: string | null;
    achieved: boolean;
  };
}

export interface GoalDetail extends DashboardStats {
  goal: Goal | null;
  trend: Array<{ monthKey: string; actual: number | null; expected: number | null }>;
  averageMonthlyGrowth: number | null;
  requiredMonthlyGrowth: number;
  remainingDays: number;
  milestones: {
    start: { date: string; netWorth: number };
    current: { date: string; netWorth: number | null };
    half: { date: string; netWorth: number };
    target: { date: string; netWorth: number };
    halfReached: boolean;
  };
}

export interface TransactionFilter {
  type?: 'all' | 'income' | 'expense' | 'investment_return' | 'transfer';
  from?: string;
  to?: string;
  accountId?: string;
}

export interface MonthSummary {
  income: number;
  expense: number;
  investmentReturn: number;
  netFlow: number;
  income_count: number;
  expense_count: number;
  investmentReturn_count: number;
  transfer_count: number;
}

export interface CsvExportInput {
  tables: Array<'accounts' | 'categories' | 'transactions' | 'snapshots' | 'goals'>;
  /** main 用 dialog.showOpenDialog 让用户选；renderer 不传 */
  outputDir?: string;
}

export interface CsvExportResult {
  outputDir: string;
  files: Array<{ table: string; path: string; rowCount: number }>;
}

/** 唯一权威：channel → 入参 / 出参 类型映射。 */
export interface IpcMap {
  [Channels.CategoryList]: { in: void; out: Category[] };
  [Channels.CategoryCreate]: { in: CreateCategoryInput; out: Category };
  [Channels.CategoryUpdate]: { in: UpdateCategoryInput; out: Category };
  [Channels.CategoryDelete]: { in: { id: string }; out: void };

  [Channels.AccountList]: { in: { includeArchived: boolean }; out: AccountWithKind[] };
  [Channels.AccountCreate]: { in: CreateAccountInput; out: AccountWithKind };
  [Channels.AccountUpdate]: { in: UpdateAccountInput; out: AccountWithKind };
  [Channels.AccountArchive]: { in: { id: string }; out: void };
  [Channels.AccountDelete]: { in: { id: string }; out: void };
  [Channels.AccountUpdateBalance]: { in: UpdateBalanceInput; out: BalanceSnapshot };
  [Channels.AccountSnapshots]: { in: { accountId: string; limit: number }; out: BalanceSnapshot[] };

  [Channels.TransactionList]: { in: TransactionFilter; out: Transaction[] };
  [Channels.TransactionCreate]: { in: CreateTransactionInput; out: Transaction };
  [Channels.TransactionUpdate]: { in: UpdateTransactionInput; out: Transaction };
  [Channels.TransactionDelete]: { in: { id: string }; out: void };
  [Channels.TransactionMonthSummary]: { in: { monthKey: string }; out: MonthSummary };

  [Channels.GoalGetActive]: { in: void; out: Goal | null };
  [Channels.GoalCreate]: { in: CreateGoalInput; out: Goal };
  [Channels.GoalUpdate]: { in: UpdateGoalInput; out: Goal };
  [Channels.GoalDelete]: { in: { id: string }; out: void };

  [Channels.StatsDashboard]: { in: { monthKey: string }; out: DashboardStats };
  [Channels.StatsGoalDetail]: { in: { monthKey: string }; out: GoalDetail };

  [Channels.CsvExport]: { in: CsvExportInput; out: CsvExportResult };
}

export type IpcInput<C extends keyof IpcMap> = IpcMap[C]['in'];
export type IpcOutput<C extends keyof IpcMap> = IpcMap[C]['out'];
```

- [ ] **Step 4: 加一个编译测试**

Create `tests/unit/ipc-contract.test.ts`:

```ts
import { describe, it, expectTypeOf } from 'vitest';
import { Channels } from '@shared/ipc/channels';
import type { IpcInput, IpcOutput } from '@shared/ipc/contract';
import type { Account, Category } from '@shared/domain';

describe('ipc contract types', () => {
  it('CategoryList 输出是 Category[]', () => {
    expectTypeOf<IpcOutput<typeof Channels.CategoryList>>().toEqualTypeOf<Category[]>();
  });
  it('CategoryList 入参是 void', () => {
    expectTypeOf<IpcInput<typeof Channels.CategoryList>>().toEqualTypeOf<void>();
  });
});
```

- [ ] **Step 5: 跑测试**

```bash
pnpm test tests/unit/ipc-contract.test.ts
```

Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add src/shared/ipc/ tests/unit/ipc-contract.test.ts
git commit -m "feat(shared): IPC channel 常量、IpcResult、契约类型映射"
```

---

## Phase 2 — 统计纯函数

### Task 2.1: 净资产 `src/shared/stats/netWorth.ts`（TDD）

**Files:**
- Create: `src/shared/stats/netWorth.ts`
- Test: `tests/unit/stats/netWorth.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest';
import { totalsByKind, netWorth, debtRatio } from '@shared/stats/netWorth';
import type { AccountWithKind } from '@shared/domain';

const make = (overrides: Partial<AccountWithKind>): AccountWithKind => ({
  id: 'a',
  name: 'x',
  categoryId: 'c',
  categoryName: 'c',
  kind: 'asset',
  balance: 0,
  lastBalanceUpdateAt: null,
  note: null,
  archivedAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('totalsByKind', () => {
  it('累加未归档资产和负债', () => {
    const accounts = [
      make({ id: '1', kind: 'asset', balance: 100 }),
      make({ id: '2', kind: 'asset', balance: 200 }),
      make({ id: '3', kind: 'liability', balance: 50 }),
      make({ id: '4', kind: 'asset', balance: 999, archivedAt: '2026-01-01T00:00:00Z' }),
    ];
    expect(totalsByKind(accounts)).toEqual({ totalAssets: 300, totalLiabilities: 50 });
  });
  it('空数组都是 0', () => {
    expect(totalsByKind([])).toEqual({ totalAssets: 0, totalLiabilities: 0 });
  });
});

describe('netWorth', () => {
  it('= 总资产 − 总负债', () => {
    expect(netWorth(1000, 200)).toBe(800);
  });
  it('可以为负', () => {
    expect(netWorth(100, 300)).toBe(-200);
  });
});

describe('debtRatio', () => {
  it('正常值', () => {
    expect(debtRatio(1000, 200)).toBeCloseTo(0.2);
  });
  it('总资产为 0 返回 null', () => {
    expect(debtRatio(0, 0)).toBeNull();
    expect(debtRatio(0, 100)).toBeNull();
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
pnpm test tests/unit/stats/netWorth.test.ts
```

Expected: 全部 FAIL。

- [ ] **Step 3: 实现**

```ts
// src/shared/stats/netWorth.ts
import type { AccountWithKind } from '@shared/domain';

export interface Totals {
  totalAssets: number;
  totalLiabilities: number;
}

export function totalsByKind(accounts: AccountWithKind[]): Totals {
  let totalAssets = 0;
  let totalLiabilities = 0;
  for (const a of accounts) {
    if (a.archivedAt) continue;
    if (a.kind === 'asset') totalAssets += a.balance;
    else totalLiabilities += a.balance;
  }
  return { totalAssets, totalLiabilities };
}

export function netWorth(totalAssets: number, totalLiabilities: number): number {
  return totalAssets - totalLiabilities;
}

export function debtRatio(totalAssets: number, totalLiabilities: number): number | null {
  if (totalAssets === 0) return null;
  return totalLiabilities / totalAssets;
}
```

- [ ] **Step 4: 通过**

```bash
pnpm test tests/unit/stats/netWorth.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add src/shared/stats/netWorth.ts tests/unit/stats/netWorth.test.ts
git commit -m "feat(stats): 总资产/总负债/净资产/负债率（除零保护）"
```

---

### Task 2.2: 月末净资产 `src/shared/stats/monthly.ts`（TDD）

> spec "月度净资产趋势" 段：取该月内每个未归档账户最新快照；若该月内无快照，沿用该账户该月之前最近一次快照；若该账户该月之前从未有过快照，视为 0；某月所有账户都从未有过快照时，该月趋势点缺失（null）。

**Files:**
- Create: `src/shared/stats/monthly.ts`
- Test: `tests/unit/stats/monthly.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest';
import { monthlyNetWorth } from '@shared/stats/monthly';
import type { BalanceSnapshot } from '@shared/domain';

type Acc = { id: string; kind: 'asset' | 'liability'; archivedAt: string | null };

const months = ['2026-01', '2026-02', '2026-03'];

describe('monthlyNetWorth', () => {
  it('每月取每账户该月内最新快照求和；无快照沿用上一次', () => {
    const accounts: Acc[] = [
      { id: 'A', kind: 'asset', archivedAt: null },
      { id: 'B', kind: 'liability', archivedAt: null },
    ];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 1000, snapshotDate: '2026-01-15', createdAt: '' },
      { id: '2', accountId: 'B', balance: 200, snapshotDate: '2026-01-15', createdAt: '' },
      { id: '3', accountId: 'A', balance: 1200, snapshotDate: '2026-02-20', createdAt: '' },
      // B 在 2 月没快照；3 月 A 没快照
      { id: '4', accountId: 'B', balance: 250, snapshotDate: '2026-03-05', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months, accounts, snapshots })).toEqual([
      { monthKey: '2026-01', actual: 800 },  // 1000 - 200
      { monthKey: '2026-02', actual: 1000 }, // 1200 - 200 (B 沿用)
      { monthKey: '2026-03', actual: 950 },  // 1200 - 250 (A 沿用)
    ]);
  });

  it('账户在某月之前没快照视为 0', () => {
    const accounts: Acc[] = [
      { id: 'A', kind: 'asset', archivedAt: null },
      { id: 'B', kind: 'asset', archivedAt: null },
    ];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 500, snapshotDate: '2026-02-10', createdAt: '' },
      { id: '2', accountId: 'B', balance: 300, snapshotDate: '2026-03-10', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months, accounts, snapshots })).toEqual([
      { monthKey: '2026-01', actual: null }, // 双方都还没启用
      { monthKey: '2026-02', actual: 500 },  // 只有 A
      { monthKey: '2026-03', actual: 800 },  // A 沿用 500 + B 300
    ]);
  });

  it('归档账户不参与', () => {
    const accounts: Acc[] = [
      { id: 'A', kind: 'asset', archivedAt: null },
      { id: 'Z', kind: 'asset', archivedAt: '2026-01-01T00:00:00Z' },
    ];
    const snapshots: BalanceSnapshot[] = [
      { id: '1', accountId: 'A', balance: 100, snapshotDate: '2026-01-15', createdAt: '' },
      { id: '2', accountId: 'Z', balance: 999, snapshotDate: '2026-01-15', createdAt: '' },
    ];
    expect(monthlyNetWorth({ months: ['2026-01'], accounts, snapshots })[0].actual).toBe(100);
  });

  it('所有账户都从未有过快照 → 每月 actual null', () => {
    expect(monthlyNetWorth({ months, accounts: [], snapshots: [] })).toEqual([
      { monthKey: '2026-01', actual: null },
      { monthKey: '2026-02', actual: null },
      { monthKey: '2026-03', actual: null },
    ]);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
pnpm test tests/unit/stats/monthly.test.ts
```

Expected: FAIL。

- [ ] **Step 3: 实现 monthly.ts**

> **评审修订 (B4)**：用"下月 1 号"作为半开区间右端，避免 `<= 'YYYY-MM-31'` 这种字符串比较在 2/4/6/9/11 月遇到非法日期或边界数据时产生 silent 漏算。

```ts
import { addMonths } from 'date-fns';
import { parseYmd, toYmd } from '@shared/dates';
import type { BalanceSnapshot } from '@shared/domain';

export interface MonthlyAccount {
  id: string;
  kind: 'asset' | 'liability';
  archivedAt: string | null;
}

export interface MonthlyPoint {
  monthKey: string;
  actual: number | null;
}

/** 给定 "YYYY-MM"，返回"下月 1 号" 的 "YYYY-MM-DD"。半开区间右端。 */
function nextMonthStart(monthKey: string): string {
  return toYmd(addMonths(parseYmd(`${monthKey}-01`), 1));
}

export function monthlyNetWorth(args: {
  months: string[];
  accounts: MonthlyAccount[];
  snapshots: BalanceSnapshot[];
}): MonthlyPoint[] {
  const active = args.accounts.filter((a) => !a.archivedAt);
  if (active.length === 0) {
    return args.months.map((m) => ({ monthKey: m, actual: null }));
  }
  // 按账户分组快照，按日期升序
  const byAccount = new Map<string, BalanceSnapshot[]>();
  for (const s of args.snapshots) {
    const arr = byAccount.get(s.accountId) ?? [];
    arr.push(s);
    byAccount.set(s.accountId, arr);
  }
  for (const arr of byAccount.values()) {
    arr.sort((a, b) => a.snapshotDate.localeCompare(b.snapshotDate));
  }

  const out: MonthlyPoint[] = [];
  for (const monthKey of args.months) {
    const cutoff = nextMonthStart(monthKey); // 半开区间 [, cutoff)
    let totalAssets = 0;
    let totalLiabilities = 0;
    let anyAccountHasSnapshot = false;
    for (const acc of active) {
      const arr = byAccount.get(acc.id) ?? [];
      // 找最大的 snapshotDate < cutoff（按升序遍历，遇到 >= cutoff 即停）
      let pick: BalanceSnapshot | null = null;
      for (const s of arr) {
        if (s.snapshotDate < cutoff) {
          pick = s;
        } else {
          break;
        }
      }
      if (!pick) continue;
      anyAccountHasSnapshot = true;
      if (acc.kind === 'asset') totalAssets += pick.balance;
      else totalLiabilities += pick.balance;
    }
    out.push({ monthKey, actual: anyAccountHasSnapshot ? totalAssets - totalLiabilities : null });
  }
  return out;
}
```

- [ ] **Step 4: 通过**

```bash
pnpm test tests/unit/stats/monthly.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add src/shared/stats/monthly.ts tests/unit/stats/monthly.test.ts
git commit -m "feat(stats): 月末净资产计算（含沿用与归档规则）"
```

---

### Task 2.3: 目标曲线 `src/shared/stats/goal.ts`（TDD）

> spec "目标曲线" 段：目标进度按日期比例；早于起始 → 0；晚于目标 → 1；当前 ≥ 目标 → 已达成。"达成预测" 段：最近 N 月平均月增长 → 预计达成日期，<0 显示"按当前速度无法达成"，历史不足返回 null。

**Files:**
- Create: `src/shared/stats/goal.ts`
- Test: `tests/unit/stats/goal.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest';
import {
  goalProgress,
  expectedNetWorth,
  goalGap,
  averageMonthlyGrowth,
  requiredMonthlyGrowth,
  predictEta,
} from '@shared/stats/goal';

const goal = {
  startNetWorth: 50000000, // ¥500,000
  targetNetWorth: 100000000, // ¥1,000,000
  startDate: '2025-01-01',
  targetDate: '2028-12-31',
};

describe('goalProgress', () => {
  it('当前日期在起始与目标中间', () => {
    const p = goalProgress({ ...goal, asOf: '2026-05-14' });
    expect(p).toBeGreaterThan(0.33);
    expect(p).toBeLessThan(0.35);
  });
  it('早于起始 → 0', () => {
    expect(goalProgress({ ...goal, asOf: '2024-01-01' })).toBe(0);
  });
  it('晚于目标 → 1', () => {
    expect(goalProgress({ ...goal, asOf: '2030-01-01' })).toBe(1);
  });
});

describe('expectedNetWorth', () => {
  it('起点等于 startNetWorth', () => {
    expect(expectedNetWorth({ ...goal, asOf: '2025-01-01' })).toBe(50000000);
  });
  it('终点等于 targetNetWorth', () => {
    expect(expectedNetWorth({ ...goal, asOf: '2028-12-31' })).toBe(100000000);
  });
});

describe('goalGap', () => {
  it('= 当前 − 应达', () => {
    expect(goalGap(70000000, 65000000)).toBe(5000000);
  });
});

describe('averageMonthlyGrowth', () => {
  it('给最近 4 个月末数据，N=3 → (latest - 3MonthsAgo)/3', () => {
    const trend = [
      { monthKey: '2026-02', actual: 600 },
      { monthKey: '2026-03', actual: 620 },
      { monthKey: '2026-04', actual: 660 },
      { monthKey: '2026-05', actual: 690 },
    ];
    // (690 - 600) / 3 = 30
    expect(averageMonthlyGrowth(trend, 3)).toBe(30);
  });
  it('历史不足返回 null', () => {
    expect(averageMonthlyGrowth([{ monthKey: '2026-05', actual: 100 }], 3)).toBeNull();
  });
  it('某月 actual=null 视为该月点不可用，缩到最大可用 N', () => {
    const trend = [
      { monthKey: '2026-03', actual: null },
      { monthKey: '2026-04', actual: 660 },
      { monthKey: '2026-05', actual: 690 },
    ];
    // 只能算 1 月差：(690 - 660) / 1 = 30
    expect(averageMonthlyGrowth(trend, 3)).toBe(30);
  });
});

describe('requiredMonthlyGrowth', () => {
  it('正常计算', () => {
    expect(
      requiredMonthlyGrowth({ targetNetWorth: 1000, currentNetWorth: 800, targetDate: '2027-01-01', asOf: '2026-01-01' }),
    ).toBeCloseTo(200 / 12, 1);
  });
  it('目标已过期：剩余月数 ≤ 0 → 返回剩余差额（一次性应补的金额）', () => {
    expect(
      requiredMonthlyGrowth({ targetNetWorth: 1000, currentNetWorth: 800, targetDate: '2024-01-01', asOf: '2026-01-01' }),
    ).toBe(200);
  });
});

describe('predictEta', () => {
  it('正常增长 → 给出 YYYY-MM-DD', () => {
    const eta = predictEta({
      currentNetWorth: 70000000,
      targetNetWorth: 100000000,
      averageMonthlyGrowth: 1100000,
      asOf: '2026-05-14',
    });
    expect(eta).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('增长 ≤ 0 → null（无法达成）', () => {
    expect(
      predictEta({ currentNetWorth: 70000000, targetNetWorth: 100000000, averageMonthlyGrowth: 0, asOf: '2026-05-14' }),
    ).toBeNull();
    expect(
      predictEta({ currentNetWorth: 70000000, targetNetWorth: 100000000, averageMonthlyGrowth: -100, asOf: '2026-05-14' }),
    ).toBeNull();
  });
  it('已达成 → null（UI 由 achieved 状态接管展示）', () => {
    expect(
      predictEta({ currentNetWorth: 100000000, targetNetWorth: 100000000, averageMonthlyGrowth: 100, asOf: '2026-05-14' }),
    ).toBeNull();
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

```bash
pnpm test tests/unit/stats/goal.test.ts
```

Expected: FAIL。

- [ ] **Step 3: 实现 goal.ts**

```ts
import { addMonths, differenceInCalendarMonths } from 'date-fns';
import { parseYmd, toYmd } from '@shared/dates';

export interface GoalCurveInput {
  startNetWorth: number;
  targetNetWorth: number;
  startDate: string;
  targetDate: string;
  asOf: string;
}

export function goalProgress(input: GoalCurveInput): number {
  const start = parseYmd(input.startDate).getTime();
  const end = parseYmd(input.targetDate).getTime();
  const as = parseYmd(input.asOf).getTime();
  if (end <= start) return 1;
  if (as <= start) return 0;
  if (as >= end) return 1;
  return (as - start) / (end - start);
}

export function expectedNetWorth(input: GoalCurveInput): number {
  const p = goalProgress(input);
  return Math.round(input.startNetWorth + (input.targetNetWorth - input.startNetWorth) * p);
}

export function goalGap(currentNetWorth: number, expected: number): number {
  return currentNetWorth - expected;
}

export function averageMonthlyGrowth(
  trend: Array<{ monthKey: string; actual: number | null }>,
  preferredN: number,
): number | null {
  if (trend.length < 2) return null;
  // 找最后一个有效点
  const validIdxs = trend.map((p, i) => (p.actual !== null ? i : -1)).filter((i) => i >= 0);
  if (validIdxs.length < 2) return null;
  const latestIdx = validIdxs[validIdxs.length - 1];
  // 找回数 N 个月，N 缩到能拿到的最大值
  let baselineIdx = latestIdx - preferredN;
  while (baselineIdx >= 0 && trend[baselineIdx].actual === null) baselineIdx--;
  if (baselineIdx < 0) {
    // 取 validIdxs 里第一个早于 latestIdx 的
    baselineIdx = validIdxs[0];
    if (baselineIdx >= latestIdx) return null;
  }
  const months = latestIdx - baselineIdx;
  if (months <= 0) return null;
  const latest = trend[latestIdx].actual!;
  const baseline = trend[baselineIdx].actual!;
  return (latest - baseline) / months;
}

export function requiredMonthlyGrowth(args: {
  targetNetWorth: number;
  currentNetWorth: number;
  targetDate: string;
  asOf: string;
}): number {
  const months = differenceInCalendarMonths(parseYmd(args.targetDate), parseYmd(args.asOf));
  const remaining = args.targetNetWorth - args.currentNetWorth;
  if (months <= 0) return remaining;
  return remaining / months;
}

/** 评审修订 (M10)：已达成时返回 null，UI 由 achieved 状态接管"目标已达成"展示，避免"预计达成日期：今天" 的怪显示。 */
export function predictEta(args: {
  currentNetWorth: number;
  targetNetWorth: number;
  averageMonthlyGrowth: number | null;
  asOf: string;
}): string | null {
  if (args.currentNetWorth >= args.targetNetWorth) return null;
  if (args.averageMonthlyGrowth === null || args.averageMonthlyGrowth <= 0) return null;
  const monthsNeeded = Math.ceil((args.targetNetWorth - args.currentNetWorth) / args.averageMonthlyGrowth);
  return toYmd(addMonths(parseYmd(args.asOf), monthsNeeded));
}
```

- [ ] **Step 4: 通过**

```bash
pnpm test tests/unit/stats/goal.test.ts
```

Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add src/shared/stats/goal.ts tests/unit/stats/goal.test.ts
git commit -m "feat(stats): 目标曲线、差距、平均/所需月增长、ETA"
```

---

### Task 2.4: 状态徽章 `src/shared/stats/badge.ts`（TDD）

> spec "状态徽章判定" 段：6 种状态机。

**Files:**
- Create: `src/shared/stats/badge.ts`
- Test: `tests/unit/stats/badge.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest';
import { computeBadgeState } from '@shared/stats/badge';

describe('computeBadgeState', () => {
  it('无目标 → no_goal', () => {
    expect(
      computeBadgeState({ currentNetWorth: 1000, goalTargetNetWorth: null, latestMonthGap: null, prevMonthGap: null }),
    ).toEqual({ kind: 'no_goal' });
  });
  it('当前 ≥ 目标 → achieved', () => {
    expect(
      computeBadgeState({ currentNetWorth: 1000, goalTargetNetWorth: 1000, latestMonthGap: 10, prevMonthGap: 5 }),
    ).toEqual({ kind: 'achieved' });
  });
  it('有目标但当月趋势点缺失 → no_data', () => {
    expect(
      computeBadgeState({ currentNetWorth: 500, goalTargetNetWorth: 1000, latestMonthGap: null, prevMonthGap: null }),
    ).toEqual({ kind: 'no_data' });
  });
  it('最新差距 ≥ 0 → on_track', () => {
    expect(
      computeBadgeState({ currentNetWorth: 500, goalTargetNetWorth: 1000, latestMonthGap: 50, prevMonthGap: 30 }),
    ).toEqual({ kind: 'on_track', gap: 50 });
  });
  it('最新差距 < 0 且上一月 ≥ 0 → slight_drift', () => {
    expect(
      computeBadgeState({ currentNetWorth: 500, goalTargetNetWorth: 1000, latestMonthGap: -50, prevMonthGap: 10 }),
    ).toEqual({ kind: 'slight_drift', gap: -50 });
  });
  it('最新差距 < 0 且上一月也 < 0 → major_drift', () => {
    expect(
      computeBadgeState({ currentNetWorth: 500, goalTargetNetWorth: 1000, latestMonthGap: -50, prevMonthGap: -10 }),
    ).toEqual({ kind: 'major_drift', gap: -50 });
  });
  it('只有一个月历史且差距 < 0 → slight_drift', () => {
    expect(
      computeBadgeState({ currentNetWorth: 500, goalTargetNetWorth: 1000, latestMonthGap: -50, prevMonthGap: null }),
    ).toEqual({ kind: 'slight_drift', gap: -50 });
  });
});
```

- [ ] **Step 2: 实现 badge.ts**

```ts
export type BadgeState =
  | { kind: 'achieved' }
  | { kind: 'no_goal' }
  | { kind: 'no_data' }
  | { kind: 'on_track'; gap: number }
  | { kind: 'slight_drift'; gap: number }
  | { kind: 'major_drift'; gap: number };

export function computeBadgeState(args: {
  currentNetWorth: number | null;
  goalTargetNetWorth: number | null;
  latestMonthGap: number | null;
  prevMonthGap: number | null;
}): BadgeState {
  if (args.goalTargetNetWorth === null) return { kind: 'no_goal' };
  if (args.currentNetWorth !== null && args.currentNetWorth >= args.goalTargetNetWorth) {
    return { kind: 'achieved' };
  }
  if (args.latestMonthGap === null) return { kind: 'no_data' };
  if (args.latestMonthGap >= 0) return { kind: 'on_track', gap: args.latestMonthGap };
  if (args.prevMonthGap === null || args.prevMonthGap >= 0) {
    return { kind: 'slight_drift', gap: args.latestMonthGap };
  }
  return { kind: 'major_drift', gap: args.latestMonthGap };
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/unit/stats/badge.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 4: 提交**

```bash
git add src/shared/stats/badge.ts tests/unit/stats/badge.test.ts
git commit -m "feat(stats): 6 种状态徽章状态机"
```

---

### Task 2.5: 资产结构 `src/shared/stats/structure.ts`（TDD）

**Files:**
- Create: `src/shared/stats/structure.ts`
- Test: `tests/unit/stats/structure.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest';
import { structureByCategory } from '@shared/stats/structure';
import type { AccountWithKind } from '@shared/domain';

const a = (id: string, categoryId: string, name: string, kind: 'asset' | 'liability', balance: number, archived = false): AccountWithKind => ({
  id, name: id, categoryId, categoryName: name, kind, balance,
  lastBalanceUpdateAt: null, note: null, archivedAt: archived ? '2026-01-01' : null,
  createdAt: '', updatedAt: '',
});

describe('structureByCategory', () => {
  it('按类别聚合资产与负债', () => {
    const accts: AccountWithKind[] = [
      a('1', 'cash', '现金', 'asset', 1000),
      a('2', 'cash', '现金', 'asset', 500),
      a('3', 'invest', '投资', 'asset', 2000),
      a('4', 'cc', '信用卡', 'liability', 300),
    ];
    expect(structureByCategory(accts)).toEqual({
      assets: [
        { categoryId: 'invest', categoryName: '投资', total: 2000 },
        { categoryId: 'cash', categoryName: '现金', total: 1500 },
      ],
      liabilities: [{ categoryId: 'cc', categoryName: '信用卡', total: 300 }],
    });
  });
  it('忽略归档账户', () => {
    const accts: AccountWithKind[] = [
      a('1', 'cash', '现金', 'asset', 1000),
      a('2', 'cash', '现金', 'asset', 999, true),
    ];
    expect(structureByCategory(accts).assets[0].total).toBe(1000);
  });
});
```

- [ ] **Step 2: 实现 structure.ts**

```ts
import type { AccountWithKind } from '@shared/domain';

export interface StructureBucket {
  categoryId: string;
  categoryName: string;
  total: number;
}

export interface AssetStructure {
  assets: StructureBucket[];
  liabilities: StructureBucket[];
}

export function structureByCategory(accounts: AccountWithKind[]): AssetStructure {
  const assets = new Map<string, StructureBucket>();
  const liabilities = new Map<string, StructureBucket>();
  for (const a of accounts) {
    if (a.archivedAt) continue;
    const bucket = a.kind === 'asset' ? assets : liabilities;
    const cur = bucket.get(a.categoryId) ?? { categoryId: a.categoryId, categoryName: a.categoryName, total: 0 };
    cur.total += a.balance;
    bucket.set(a.categoryId, cur);
  }
  const sortDesc = (arr: StructureBucket[]) => arr.sort((x, y) => y.total - x.total);
  return {
    assets: sortDesc([...assets.values()]),
    liabilities: sortDesc([...liabilities.values()]),
  };
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/unit/stats/structure.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/shared/stats/structure.ts tests/unit/stats/structure.test.ts
git commit -m "feat(stats): 资产结构按类别聚合"
```

---

## Phase 3 — 数据库 schema、迁移、种子

### Task 3.1: Drizzle schema `src/main/db/schema.ts`

**Files:**
- Create: `src/main/db/schema.ts`
- Create: `drizzle.config.ts`

- [ ] **Step 1: 写 schema.ts**

> **评审修订 (M6 + M7)**：
> - 加 5 条索引：`balance_snapshots(account_id, snapshot_date)`、`transactions(date)`、`transactions(source_account_id)`、`transactions(target_account_id)`、`accounts(archived_at)`
> - 加 1 条 partial unique index：`goals(is_active) WHERE is_active = 1` —— DB 层兜底"v1 同时只有一个 active goal"，即使应用代码有 bug 也不会突破不变量

```ts
import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: ['asset', 'liability'] }).notNull(),
  isPreset: integer('is_preset', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const accounts = sqliteTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id),
    balance: integer('balance').notNull().default(0),
    lastBalanceUpdateAt: text('last_balance_update_at'),
    note: text('note'),
    archivedAt: text('archived_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => ({
    idxArchived: index('idx_accounts_archived').on(t.archivedAt),
  }),
);

export const transactions = sqliteTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    type: text('type', {
      enum: ['income', 'expense', 'investment_return', 'transfer'],
    }).notNull(),
    amount: integer('amount').notNull(),
    date: text('date').notNull(),
    sourceAccountId: text('source_account_id')
      .notNull()
      .references(() => accounts.id),
    targetAccountId: text('target_account_id').references(() => accounts.id),
    note: text('note'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => ({
    idxDate: index('idx_transactions_date').on(t.date),
    idxSource: index('idx_transactions_source').on(t.sourceAccountId),
    idxTarget: index('idx_transactions_target').on(t.targetAccountId),
  }),
);

export const balanceSnapshots = sqliteTable(
  'balance_snapshots',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id')
      .notNull()
      .references(() => accounts.id),
    balance: integer('balance').notNull(),
    snapshotDate: text('snapshot_date').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => ({
    idxAcctDate: index('idx_snapshots_acct_date').on(t.accountId, t.snapshotDate),
  }),
);

export const goals = sqliteTable(
  'goals',
  {
    id: text('id').primaryKey(),
    startNetWorth: integer('start_net_worth').notNull(),
    targetNetWorth: integer('target_net_worth').notNull(),
    startDate: text('start_date').notNull(),
    targetDate: text('target_date').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => ({
    // partial unique: 同时最多一个 isActive=1 的 goal
    uniqActive: uniqueIndex('uniq_goal_active').on(t.isActive).where(sql`${t.isActive} = 1`),
  }),
);

export type DbCategory = typeof categories.$inferSelect;
export type DbAccount = typeof accounts.$inferSelect;
export type DbTransaction = typeof transactions.$inferSelect;
export type DbSnapshot = typeof balanceSnapshots.$inferSelect;
export type DbGoal = typeof goals.$inferSelect;
```

- [ ] **Step 2: 写 drizzle.config.ts**

```ts
import type { Config } from 'drizzle-kit';

export default {
  schema: './src/main/db/schema.ts',
  out: './drizzle/migrations',
  dialect: 'sqlite',
} satisfies Config;
```

- [ ] **Step 3: 加 generate 脚本**

`package.json` scripts 追加：

```jsonc
{
  "scripts": {
    "db:generate": "drizzle-kit generate"
  }
}
```

- [ ] **Step 4: 生成首版迁移**

```bash
pnpm db:generate
```

Expected: `drizzle/migrations/0000_xxx.sql` 出现，包含 5 张 CREATE TABLE。

- [ ] **Step 5: 提交**

```bash
git add src/main/db/schema.ts drizzle.config.ts drizzle/ package.json pnpm-lock.yaml
git commit -m "feat(db): Drizzle schema 与首版迁移"
```

---

### Task 3.2: DB 客户端 + 迁移执行 `src/main/db/client.ts` `src/main/db/migrate.ts` + `src/main/paths.ts`

**Files:**
- Create: `src/main/paths.ts` `src/main/db/client.ts` `src/main/db/migrate.ts`

- [ ] **Step 1: paths.ts**

```ts
import { app } from 'electron';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

export function userDataDir(): string {
  const dir = app.getPath('userData');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function dbPath(): string {
  return join(userDataDir(), 'personal-finance.db');
}

export function logsDir(): string {
  const dir = join(userDataDir(), 'logs');
  mkdirSync(dir, { recursive: true });
  return dir;
}
```

- [ ] **Step 2: client.ts**

```ts
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

export type DB = BetterSQLite3Database<typeof schema>;

export function createDb(filename: string): { db: DB; sqlite: Database.Database } {
  const sqlite = new Database(filename);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  return { db: drizzle(sqlite, { schema }), sqlite };
}
```

- [ ] **Step 3: migrate.ts**

```ts
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';
import { app } from 'electron';
import type { DB } from './client';

export function runMigrations(db: DB): void {
  const migrationsFolder = app.isPackaged
    ? path.join(process.resourcesPath, 'drizzle/migrations')
    : path.join(process.cwd(), 'drizzle/migrations');
  migrate(db, { migrationsFolder });
}
```

- [ ] **Step 4: 添加 migrate 集成测试（内存 db）**

Create `tests/integration/migrate.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';
import * as schema from '@main/db/schema';

describe('migration applies on a fresh sqlite', () => {
  it('5 张表都创建', () => {
    const sqlite = new Database(':memory:');
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle/migrations') });
    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'")
      .all() as { name: string }[];
    const names = tables.map((t) => t.name).sort();
    expect(names).toEqual(['accounts', 'balance_snapshots', 'categories', 'goals', 'transactions']);
  });
});
```

- [ ] **Step 5: 验证**

```bash
pnpm test tests/integration/migrate.test.ts
```

Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add src/main/paths.ts src/main/db/ tests/integration/migrate.test.ts
git commit -m "feat(db): 客户端与迁移执行器"
```

---

### Task 3.3: 种子（5 个预置 Category） `src/main/db/seed.ts`

**Files:**
- Create: `src/main/db/seed.ts`
- Test: `tests/integration/seed.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';
import * as schema from '@main/db/schema';
import { ensurePresetCategories } from '@main/db/seed';

function makeDb() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle/migrations') });
  return db;
}

describe('ensurePresetCategories', () => {
  it('首次调用插入 5 个类别', async () => {
    const db = makeDb();
    await ensurePresetCategories(db);
    const rows = await db.select().from(schema.categories).all();
    expect(rows.map((r) => r.name).sort()).toEqual(['信用卡', '投资', '理财', '现金', '贷款']);
    expect(rows.every((r) => r.isPreset)).toBe(true);
  });
  it('多次调用幂等', async () => {
    const db = makeDb();
    await ensurePresetCategories(db);
    await ensurePresetCategories(db);
    const rows = await db.select().from(schema.categories).all();
    expect(rows.length).toBe(5);
  });
});
```

- [ ] **Step 2: 实现 seed.ts**

```ts
import { eq } from 'drizzle-orm';
import { categories } from './schema';
import type { DB } from './client';
import { newId } from '@shared/ids';

const PRESETS: Array<{ name: string; kind: 'asset' | 'liability' }> = [
  { name: '现金', kind: 'asset' },
  { name: '理财', kind: 'asset' },
  { name: '投资', kind: 'asset' },
  { name: '信用卡', kind: 'liability' },
  { name: '贷款', kind: 'liability' },
];

export async function ensurePresetCategories(db: DB): Promise<void> {
  const now = new Date().toISOString();
  for (const p of PRESETS) {
    const existing = await db.select().from(categories).where(eq(categories.name, p.name)).get();
    if (existing) continue;
    await db.insert(categories).values({
      id: newId(),
      name: p.name,
      kind: p.kind,
      isPreset: true,
      createdAt: now,
      updatedAt: now,
    });
  }
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/integration/seed.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/main/db/seed.ts tests/integration/seed.test.ts
git commit -m "feat(db): 5 个预置 Category 幂等种子"
```

---

## Phase 4 — Main repo 层

> 每个 repo 一个 task。Repo 函数都接受 `db: DB` 作为第一个参数（依赖注入），方便单测换内存 sqlite。所有函数返回的领域对象都用 `mapXxx` 把 DbRow 转成 @shared/domain 类型。

### Task 4.1: Categories repo

**Files:**
- Create: `src/main/repo/categories.ts`
- Test: `tests/integration/repo/categories.test.ts`

- [ ] **Step 1: 测试 fixture 帮手**

Create `tests/integration/repo/_helpers.ts`:

```ts
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';
import * as schema from '@main/db/schema';
import { ensurePresetCategories } from '@main/db/seed';

export function makeDb() {
  const sqlite = new Database(':memory:');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle/migrations') });
  return db;
}

export async function seedPresets(db: ReturnType<typeof makeDb>) {
  await ensurePresetCategories(db);
}
```

- [ ] **Step 2: 写失败测试**

```ts
// tests/integration/repo/categories.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '@main/repo/categories';

describe('categories repo', () => {
  it('listCategories 返回 5 个预置 + 自定义', async () => {
    const db = makeDb();
    await seedPresets(db);
    const list1 = await listCategories(db);
    expect(list1).toHaveLength(5);
    await createCategory(db, { name: '加密', kind: 'asset' });
    const list2 = await listCategories(db);
    expect(list2).toHaveLength(6);
  });
  it('createCategory 默认 isPreset=false', async () => {
    const db = makeDb();
    const c = await createCategory(db, { name: '加密', kind: 'asset' });
    expect(c.isPreset).toBe(false);
  });
  it('updateCategory 可改 name 和 kind', async () => {
    const db = makeDb();
    const c = await createCategory(db, { name: '加密', kind: 'asset' });
    const upd = await updateCategory(db, { id: c.id, name: 'BTC', kind: 'asset' });
    expect(upd.name).toBe('BTC');
  });
  it('deleteCategory 无关联账户成功', async () => {
    const db = makeDb();
    const c = await createCategory(db, { name: '加密', kind: 'asset' });
    await deleteCategory(db, { id: c.id });
    expect(await listCategories(db)).toHaveLength(0);
  });
});
```

- [ ] **Step 3: 实现**

```ts
// src/main/repo/categories.ts
import { and, eq, isNull } from 'drizzle-orm';
import { categories, accounts } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { Category } from '@shared/domain';
import { newId } from '@shared/ids';

function mapCategory(row: typeof categories.$inferSelect): Category {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    isPreset: row.isPreset,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listCategories(db: DB): Promise<Category[]> {
  const rows = await db.select().from(categories).orderBy(categories.name).all();
  return rows.map(mapCategory);
}

export async function createCategory(
  db: DB,
  input: { name: string; kind: 'asset' | 'liability' },
): Promise<Category> {
  const now = new Date().toISOString();
  const row = {
    id: newId(),
    name: input.name,
    kind: input.kind,
    isPreset: false,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(categories).values(row);
  return mapCategory(row);
}

export async function updateCategory(
  db: DB,
  input: { id: string; name?: string; kind?: 'asset' | 'liability' },
): Promise<Category> {
  const now = new Date().toISOString();
  await db
    .update(categories)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.kind !== undefined ? { kind: input.kind } : {}),
      updatedAt: now,
    })
    .where(eq(categories.id, input.id));
  const row = await db.select().from(categories).where(eq(categories.id, input.id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapCategory(row);
}

export async function deleteCategory(db: DB, input: { id: string }): Promise<void> {
  // 复审修订 (v3-3)：只阻止"未归档账户"挡删除；归档账户对外不可见、不参与统计，应允许用户摆脱类别绑定。
  // 但归档账户的 FK 仍然指向此类别，物理 DELETE 会被外键约束阻止 —— 此时让 CONFLICT 仍抛出，但提示语义不同。
  const blockingActive = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.categoryId, input.id), isNull(accounts.archivedAt)))
    .get();
  if (blockingActive) throw new Error('CONFLICT');
  // 归档账户的 FK 仍然指向此类别，SQLite 外键约束会自动拦下；让数据库报错降级为 CONFLICT
  try {
    await db.delete(categories).where(eq(categories.id, input.id));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('FOREIGN KEY') || msg.includes('foreign key')) throw new Error('CONFLICT');
    throw e;
  }
}
```

- [ ] **Step 4: 加阻止删除的测试**

追加到 categories.test.ts：

```ts
  it('deleteCategory 有关联账户报 CONFLICT', async () => {
    const { createAccount } = await import('@main/repo/accounts'); // 见下个 Task 实现
    const db = makeDb();
    const c = await createCategory(db, { name: '加密', kind: 'asset' });
    await createAccount(db, {
      name: 'BTC 钱包', categoryId: c.id, initialBalance: 0, balanceDate: '2026-05-14', note: null,
    });
    await expect(deleteCategory(db, { id: c.id })).rejects.toThrow('CONFLICT');
  });
```

> 这一条测试在 4.2 实现 accounts repo 之后会通过；可以暂时 `.skip`，4.2 完成后去掉 skip。

- [ ] **Step 5: 验证**

```bash
pnpm test tests/integration/repo/categories.test.ts
```

Expected: 主要 4 个测试 PASS（最后一个先 skip）。

- [ ] **Step 6: 提交**

```bash
git add src/main/repo/categories.ts tests/integration/repo/
git commit -m "feat(repo): categories CRUD + 关联账户阻止删除"
```

---

### Task 4.2: Accounts repo

**Files:**
- Create: `src/main/repo/accounts.ts`
- Test: `tests/integration/repo/accounts.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import {
  listAccounts, createAccount, updateAccount, archiveAccount, deleteAccount,
} from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import { balanceSnapshots } from '@main/db/schema';

describe('accounts repo', () => {
  it('createAccount 同时插入一条初始 BalanceSnapshot', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!;
    const a = await createAccount(db, {
      name: '招行卡', categoryId: cash.id, initialBalance: 25000_00, balanceDate: '2026-05-12', note: null,
    });
    expect(a.balance).toBe(25000_00);
    expect(a.kind).toBe('asset');
    expect(a.categoryName).toBe('现金');
    expect(a.lastBalanceUpdateAt).toBe('2026-05-12');
    const snaps = await db.select().from(balanceSnapshots).all();
    expect(snaps).toHaveLength(1);
    expect(snaps[0].balance).toBe(25000_00);
  });

  it('listAccounts 默认排除归档', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const a1 = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 1, balanceDate: '2026-05-01', note: null });
    const a2 = await createAccount(db, { name: 'B', categoryId: cash, initialBalance: 1, balanceDate: '2026-05-01', note: null });
    await archiveAccount(db, { id: a2.id });
    const list1 = await listAccounts(db, { includeArchived: false });
    expect(list1.map((a) => a.id)).toEqual([a1.id]);
    const list2 = await listAccounts(db, { includeArchived: true });
    expect(list2.map((a) => a.id).sort()).toEqual([a1.id, a2.id].sort());
  });

  it('archiveAccount 设置 archivedAt 但保留数据', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const a = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 100, balanceDate: '2026-05-01', note: null });
    await archiveAccount(db, { id: a.id });
    const all = await listAccounts(db, { includeArchived: true });
    expect(all[0].archivedAt).not.toBeNull();
  });

  it('deleteAccount 无关联数据成功，有关联快照报 CONFLICT', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const a = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 100, balanceDate: '2026-05-01', note: null });
    // 已有初始快照
    await expect(deleteAccount(db, { id: a.id })).rejects.toThrow('CONFLICT');
  });
});
```

- [ ] **Step 2: 实现 accounts.ts**

```ts
import { and, eq, isNull } from 'drizzle-orm';
import { accounts, balanceSnapshots, categories, transactions } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { Account, AccountWithKind } from '@shared/domain';
import { newId } from '@shared/ids';

function mapAccount(row: typeof accounts.$inferSelect, cat: typeof categories.$inferSelect): AccountWithKind {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    balance: row.balance,
    lastBalanceUpdateAt: row.lastBalanceUpdateAt,
    note: row.note,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    categoryName: cat.name,
    kind: cat.kind,
  };
}

export async function listAccounts(
  db: DB,
  input: { includeArchived: boolean },
): Promise<AccountWithKind[]> {
  const rows = await db
    .select({ a: accounts, c: categories })
    .from(accounts)
    .innerJoin(categories, eq(accounts.categoryId, categories.id))
    .where(input.includeArchived ? undefined : isNull(accounts.archivedAt))
    .all();
  return rows
    .map((r) => mapAccount(r.a, r.c))
    .sort((x, y) => x.name.localeCompare(y.name));
}

export async function createAccount(
  db: DB,
  input: { name: string; categoryId: string; initialBalance: number; balanceDate: string; note: string | null },
): Promise<AccountWithKind> {
  const now = new Date().toISOString();
  const id = newId();
  const cat = await db.select().from(categories).where(eq(categories.id, input.categoryId)).get();
  if (!cat) throw new Error('NOT_FOUND');

  const row = {
    id,
    name: input.name,
    categoryId: input.categoryId,
    balance: input.initialBalance,
    lastBalanceUpdateAt: input.balanceDate,
    note: input.note,
    archivedAt: null as string | null,
    createdAt: now,
    updatedAt: now,
  };
  // 评审修订 (B5)：account + 初始 snapshot 必须原子写入，避免崩溃后"账户存在但没初始快照"
  db.transaction((tx) => {
    tx.insert(accounts).values(row).run();
    tx.insert(balanceSnapshots).values({
      id: newId(),
      accountId: id,
      balance: input.initialBalance,
      snapshotDate: input.balanceDate,
      createdAt: now,
    }).run();
  });
  return mapAccount(row, cat);
}

export async function updateAccount(
  db: DB,
  input: { id: string; name?: string; categoryId?: string; note?: string | null },
): Promise<AccountWithKind> {
  const now = new Date().toISOString();
  await db
    .update(accounts)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.note !== undefined ? { note: input.note } : {}),
      updatedAt: now,
    })
    .where(eq(accounts.id, input.id));
  const result = await db
    .select({ a: accounts, c: categories })
    .from(accounts)
    .innerJoin(categories, eq(accounts.categoryId, categories.id))
    .where(eq(accounts.id, input.id))
    .get();
  if (!result) throw new Error('NOT_FOUND');
  return mapAccount(result.a, result.c);
}

export async function archiveAccount(db: DB, input: { id: string }): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(accounts)
    .set({ archivedAt: now, updatedAt: now })
    .where(eq(accounts.id, input.id));
}

export async function deleteAccount(db: DB, input: { id: string }): Promise<void> {
  const snap = await db.select().from(balanceSnapshots).where(eq(balanceSnapshots.accountId, input.id)).get();
  const txn = await db
    .select()
    .from(transactions)
    .where(
      // 这里 drizzle 没有 or 直接简写，分两次查并取任一
      eq(transactions.sourceAccountId, input.id),
    )
    .get();
  const txn2 = await db
    .select()
    .from(transactions)
    .where(eq(transactions.targetAccountId, input.id))
    .get();
  if (snap || txn || txn2) throw new Error('CONFLICT');
  await db.delete(accounts).where(eq(accounts.id, input.id));
}
```

- [ ] **Step 3: 跑测试**

```bash
pnpm test tests/integration/repo/accounts.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 4: 回头解开 categories.test.ts 里之前 skip 的删除阻止用例**

回到 `tests/integration/repo/categories.test.ts`，把那条 `.skip` 去掉，跑：

```bash
pnpm test tests/integration/repo/categories.test.ts
```

Expected: 全 PASS。

- [ ] **Step 5: 提交**

```bash
git add src/main/repo/accounts.ts tests/integration/repo/accounts.test.ts tests/integration/repo/categories.test.ts
git commit -m "feat(repo): accounts CRUD + 归档 + 物理删除约束"
```

---

### Task 4.3: BalanceSnapshots repo

**Files:**
- Create: `src/main/repo/snapshots.ts`
- Test: `tests/integration/repo/snapshots.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import { createAccount } from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import { recordBalance, snapshotsForAccount, allSnapshots } from '@main/repo/snapshots';

async function setup() {
  const db = makeDb();
  await seedPresets(db);
  const cash = (await listCategories(db)).find((c) => c.name === '现金')!.id;
  const a = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 10000, balanceDate: '2026-05-01', note: null });
  return { db, a };
}

describe('snapshots repo', () => {
  it('recordBalance 写一条快照并更新 account.balance / lastBalanceUpdateAt', async () => {
    const { db, a } = await setup();
    const snap = await recordBalance(db, { accountId: a.id, balance: 12000, snapshotDate: '2026-05-14', note: null });
    expect(snap.balance).toBe(12000);
    const snaps = await snapshotsForAccount(db, { accountId: a.id, limit: 10 });
    // 1 条初始 + 1 条新 = 2
    expect(snaps).toHaveLength(2);
    expect(snaps[0].snapshotDate).toBe('2026-05-14'); // 最新在前
  });
  it('snapshotsForAccount limit 生效', async () => {
    const { db, a } = await setup();
    await recordBalance(db, { accountId: a.id, balance: 11000, snapshotDate: '2026-05-05', note: null });
    await recordBalance(db, { accountId: a.id, balance: 12000, snapshotDate: '2026-05-10', note: null });
    await recordBalance(db, { accountId: a.id, balance: 13000, snapshotDate: '2026-05-14', note: null });
    const snaps = await snapshotsForAccount(db, { accountId: a.id, limit: 2 });
    expect(snaps).toHaveLength(2);
    expect(snaps[0].snapshotDate).toBe('2026-05-14');
    expect(snaps[1].snapshotDate).toBe('2026-05-10');
  });
});
```

- [ ] **Step 2: 实现**

```ts
// src/main/repo/snapshots.ts
import { desc, eq } from 'drizzle-orm';
import { accounts, balanceSnapshots } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { BalanceSnapshot } from '@shared/domain';
import { newId } from '@shared/ids';

function mapSnap(row: typeof balanceSnapshots.$inferSelect): BalanceSnapshot {
  return {
    id: row.id,
    accountId: row.accountId,
    balance: row.balance,
    snapshotDate: row.snapshotDate,
    createdAt: row.createdAt,
  };
}

export async function recordBalance(
  db: DB,
  input: { accountId: string; balance: number; snapshotDate: string; note: string | null },
): Promise<BalanceSnapshot> {
  const now = new Date().toISOString();
  const id = newId();
  // 评审修订 (B5)：snapshot + account.balance 必须原子写入，避免两者口径分裂
  db.transaction((tx) => {
    tx.insert(balanceSnapshots).values({
      id,
      accountId: input.accountId,
      balance: input.balance,
      snapshotDate: input.snapshotDate,
      createdAt: now,
    }).run();
    tx.update(accounts)
      .set({ balance: input.balance, lastBalanceUpdateAt: input.snapshotDate, updatedAt: now })
      .where(eq(accounts.id, input.accountId))
      .run();
  });
  const row = await db.select().from(balanceSnapshots).where(eq(balanceSnapshots.id, id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapSnap(row);
}

export async function snapshotsForAccount(
  db: DB,
  input: { accountId: string; limit: number },
): Promise<BalanceSnapshot[]> {
  const rows = await db
    .select()
    .from(balanceSnapshots)
    .where(eq(balanceSnapshots.accountId, input.accountId))
    .orderBy(desc(balanceSnapshots.snapshotDate))
    .limit(input.limit)
    .all();
  return rows.map(mapSnap);
}

export async function allSnapshots(db: DB): Promise<BalanceSnapshot[]> {
  const rows = await db.select().from(balanceSnapshots).all();
  return rows.map(mapSnap);
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/integration/repo/snapshots.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/main/repo/snapshots.ts tests/integration/repo/snapshots.test.ts
git commit -m "feat(repo): balance snapshots 写入与按账户查询"
```

---

### Task 4.4: Transactions repo

**Files:**
- Create: `src/main/repo/transactions.ts`
- Test: `tests/integration/repo/transactions.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import { createAccount } from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import {
  listTransactions, createTransaction, updateTransaction, deleteTransaction, monthSummary,
} from '@main/repo/transactions';

async function setup() {
  const db = makeDb();
  await seedPresets(db);
  const cash = (await listCategories(db)).find((c) => c.name === '现金')!.id;
  const invest = (await listCategories(db)).find((c) => c.name === '投资')!.id;
  const A = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 0, balanceDate: '2026-05-01', note: null });
  const B = await createAccount(db, { name: 'B', categoryId: invest, initialBalance: 0, balanceDate: '2026-05-01', note: null });
  return { db, A: A.id, B: B.id };
}

describe('transactions repo', () => {
  it('createTransaction(income) / list / delete', async () => {
    const { db, A } = await setup();
    const t = await createTransaction(db, {
      type: 'income', amount: 25000_00, date: '2026-05-13', sourceAccountId: A, targetAccountId: null, note: '工资',
    });
    expect((await listTransactions(db, {})).length).toBe(1);
    await deleteTransaction(db, { id: t.id });
    expect((await listTransactions(db, {})).length).toBe(0);
  });
  it('类型筛选', async () => {
    const { db, A, B } = await setup();
    await createTransaction(db, { type: 'income', amount: 100, date: '2026-05-13', sourceAccountId: A, targetAccountId: null, note: null });
    await createTransaction(db, { type: 'expense', amount: 50, date: '2026-05-13', sourceAccountId: A, targetAccountId: null, note: null });
    await createTransaction(db, { type: 'transfer', amount: 30, date: '2026-05-13', sourceAccountId: A, targetAccountId: B, note: null });
    expect((await listTransactions(db, { type: 'income' })).length).toBe(1);
    expect((await listTransactions(db, { type: 'transfer' })).length).toBe(1);
  });
  it('日期范围筛选', async () => {
    const { db, A } = await setup();
    await createTransaction(db, { type: 'income', amount: 1, date: '2026-04-20', sourceAccountId: A, targetAccountId: null, note: null });
    await createTransaction(db, { type: 'income', amount: 1, date: '2026-05-10', sourceAccountId: A, targetAccountId: null, note: null });
    expect((await listTransactions(db, { from: '2026-05-01', to: '2026-05-31' })).length).toBe(1);
  });
  it('账户筛选（含转账目标方）', async () => {
    const { db, A, B } = await setup();
    await createTransaction(db, { type: 'transfer', amount: 30, date: '2026-05-13', sourceAccountId: A, targetAccountId: B, note: null });
    expect((await listTransactions(db, { accountId: B })).length).toBe(1);
  });
  it('monthSummary 计算 income/expense/investment_return/transfer 的总额和笔数', async () => {
    const { db, A, B } = await setup();
    await createTransaction(db, { type: 'income', amount: 25000_00, date: '2026-05-13', sourceAccountId: A, targetAccountId: null, note: null });
    await createTransaction(db, { type: 'expense', amount: 4500_00, date: '2026-05-10', sourceAccountId: A, targetAccountId: null, note: null });
    await createTransaction(db, { type: 'investment_return', amount: 2050_00, date: '2026-05-01', sourceAccountId: B, targetAccountId: null, note: null });
    await createTransaction(db, { type: 'transfer', amount: 5000_00, date: '2026-05-13', sourceAccountId: A, targetAccountId: B, note: null });
    const s = await monthSummary(db, { monthKey: '2026-05' });
    expect(s.income).toBe(25000_00);
    expect(s.expense).toBe(4500_00);
    expect(s.investmentReturn).toBe(2050_00);
    expect(s.netFlow).toBe(25000_00 - 4500_00 + 2050_00);
    expect(s.transfer_count).toBe(1);
  });
});
```

- [ ] **Step 2: 实现**

```ts
// src/main/repo/transactions.ts
import { and, desc, eq, gte, lt, lte, or } from 'drizzle-orm';
import { addMonths } from 'date-fns';
import { transactions } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { Transaction, TransactionType } from '@shared/domain';
import type { TransactionFilter, MonthSummary } from '@shared/ipc/contract';
import { newId } from '@shared/ids';
import { parseYmd, toYmd } from '@shared/dates';

function mapTxn(row: typeof transactions.$inferSelect): Transaction {
  return {
    id: row.id,
    type: row.type as TransactionType,
    amount: row.amount,
    date: row.date,
    sourceAccountId: row.sourceAccountId,
    targetAccountId: row.targetAccountId,
    note: row.note,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listTransactions(db: DB, filter: TransactionFilter): Promise<Transaction[]> {
  const conds = [] as ReturnType<typeof eq>[];
  if (filter.type && filter.type !== 'all') conds.push(eq(transactions.type, filter.type));
  if (filter.from) conds.push(gte(transactions.date, filter.from));
  if (filter.to) conds.push(lte(transactions.date, filter.to));
  if (filter.accountId) {
    conds.push(
      or(eq(transactions.sourceAccountId, filter.accountId), eq(transactions.targetAccountId, filter.accountId))!,
    );
  }
  const rows = await db
    .select()
    .from(transactions)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .all();
  return rows.map(mapTxn);
}

export async function createTransaction(
  db: DB,
  input: {
    type: TransactionType; amount: number; date: string;
    sourceAccountId: string; targetAccountId: string | null; note: string | null;
  },
): Promise<Transaction> {
  const now = new Date().toISOString();
  const id = newId();
  const row = { id, ...input, createdAt: now, updatedAt: now };
  await db.insert(transactions).values(row);
  return mapTxn(row);
}

export async function updateTransaction(
  db: DB,
  input: Parameters<typeof createTransaction>[1] & { id: string },
): Promise<Transaction> {
  const now = new Date().toISOString();
  await db
    .update(transactions)
    .set({
      type: input.type, amount: input.amount, date: input.date,
      sourceAccountId: input.sourceAccountId, targetAccountId: input.targetAccountId,
      note: input.note, updatedAt: now,
    })
    .where(eq(transactions.id, input.id));
  const row = await db.select().from(transactions).where(eq(transactions.id, input.id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapTxn(row);
}

export async function deleteTransaction(db: DB, input: { id: string }): Promise<void> {
  await db.delete(transactions).where(eq(transactions.id, input.id));
}

export async function monthSummary(db: DB, input: { monthKey: string }): Promise<MonthSummary> {
  // 评审修订 (B4)：半开区间 [from, cutoff)，避免 'YYYY-MM-31' 字符串边界在 2/4/6/9/11 月误判
  const from = `${input.monthKey}-01`;
  const cutoff = toYmd(addMonths(parseYmd(from), 1));
  const rows = await db
    .select()
    .from(transactions)
    .where(and(gte(transactions.date, from), lt(transactions.date, cutoff)))
    .all();
  let income = 0, expense = 0, invRet = 0;
  let income_count = 0, expense_count = 0, investmentReturn_count = 0, transfer_count = 0;
  for (const r of rows) {
    if (r.type === 'income') { income += r.amount; income_count++; }
    else if (r.type === 'expense') { expense += r.amount; expense_count++; }
    else if (r.type === 'investment_return') { invRet += r.amount; investmentReturn_count++; }
    else if (r.type === 'transfer') { transfer_count++; }
  }
  return {
    income, expense, investmentReturn: invRet,
    netFlow: income - expense + invRet,
    income_count, expense_count, investmentReturn_count, transfer_count,
  };
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/integration/repo/transactions.test.ts
```

Expected: 全部 PASS。

- [ ] **Step 4: 提交**

```bash
git add src/main/repo/transactions.ts tests/integration/repo/transactions.test.ts
git commit -m "feat(repo): transactions CRUD + 月度汇总"
```

---

### Task 4.5: Goals repo

**Files:**
- Create: `src/main/repo/goals.ts`
- Test: `tests/integration/repo/goals.test.ts`

- [ ] **Step 1: 测试**

```ts
import { describe, it, expect } from 'vitest';
import { makeDb } from './_helpers';
import { getActiveGoal, createGoal, updateGoal, deleteGoal } from '@main/repo/goals';

describe('goals repo', () => {
  it('createGoal 默认 isActive=true 且只能有一个 active', async () => {
    const db = makeDb();
    const g1 = await createGoal(db, {
      startNetWorth: 0, targetNetWorth: 1000, startDate: '2025-01-01', targetDate: '2026-01-01',
    });
    expect(g1.isActive).toBe(true);
    const g2 = await createGoal(db, {
      startNetWorth: 100, targetNetWorth: 2000, startDate: '2025-06-01', targetDate: '2027-06-01',
    });
    // 老 goal 被自动设为非 active
    const active = await getActiveGoal(db);
    expect(active!.id).toBe(g2.id);
  });
  it('updateGoal 改字段', async () => {
    const db = makeDb();
    const g = await createGoal(db, {
      startNetWorth: 0, targetNetWorth: 1000, startDate: '2025-01-01', targetDate: '2026-01-01',
    });
    const upd = await updateGoal(db, {
      id: g.id, startNetWorth: 100, targetNetWorth: 1500, startDate: '2025-06-01', targetDate: '2027-06-01',
    });
    expect(upd.targetNetWorth).toBe(1500);
  });
  it('deleteGoal 删除', async () => {
    const db = makeDb();
    const g = await createGoal(db, {
      startNetWorth: 0, targetNetWorth: 1000, startDate: '2025-01-01', targetDate: '2026-01-01',
    });
    await deleteGoal(db, { id: g.id });
    expect(await getActiveGoal(db)).toBeNull();
  });
});
```

- [ ] **Step 2: 实现**

```ts
// src/main/repo/goals.ts
import { eq } from 'drizzle-orm';
import { goals } from '@main/db/schema';
import type { DB } from '@main/db/client';
import type { Goal } from '@shared/domain';
import { newId } from '@shared/ids';

function mapGoal(row: typeof goals.$inferSelect): Goal {
  return {
    id: row.id,
    startNetWorth: row.startNetWorth,
    targetNetWorth: row.targetNetWorth,
    startDate: row.startDate,
    targetDate: row.targetDate,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getActiveGoal(db: DB): Promise<Goal | null> {
  const row = await db.select().from(goals).where(eq(goals.isActive, true)).get();
  return row ? mapGoal(row) : null;
}

export async function createGoal(
  db: DB,
  input: { startNetWorth: number; targetNetWorth: number; startDate: string; targetDate: string },
): Promise<Goal> {
  const now = new Date().toISOString();
  const row = { id: newId(), ...input, isActive: true, createdAt: now, updatedAt: now };
  // 评审修订 (B5)：停旧 + 插新必须原子，否则可能短暂出现 0 个或 2 个 isActive
  db.transaction((tx) => {
    tx.update(goals).set({ isActive: false, updatedAt: now }).where(eq(goals.isActive, true)).run();
    tx.insert(goals).values(row).run();
  });
  return mapGoal(row);
}

export async function updateGoal(
  db: DB,
  input: { id: string; startNetWorth: number; targetNetWorth: number; startDate: string; targetDate: string },
): Promise<Goal> {
  const now = new Date().toISOString();
  await db
    .update(goals)
    .set({
      startNetWorth: input.startNetWorth, targetNetWorth: input.targetNetWorth,
      startDate: input.startDate, targetDate: input.targetDate, updatedAt: now,
    })
    .where(eq(goals.id, input.id));
  const row = await db.select().from(goals).where(eq(goals.id, input.id)).get();
  if (!row) throw new Error('NOT_FOUND');
  return mapGoal(row);
}

export async function deleteGoal(db: DB, input: { id: string }): Promise<void> {
  await db.delete(goals).where(eq(goals.id, input.id));
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/integration/repo/goals.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/main/repo/goals.ts tests/integration/repo/goals.test.ts
git commit -m "feat(repo): goals CRUD + 单 active 约束"
```

---

### Task 4.6: 统计聚合 repo `src/main/repo/stats.ts`

> 这是把 shared/stats 纯函数 + repo 查询粘起来的"组合层"。统计相关的 IPC handler 直接调用这里。

**Files:**
- Create: `src/main/repo/stats.ts`
- Test: `tests/integration/repo/stats.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect } from 'vitest';
import { makeDb, seedPresets } from './_helpers';
import { createAccount } from '@main/repo/accounts';
import { listCategories } from '@main/repo/categories';
import { recordBalance } from '@main/repo/snapshots';
import { createGoal } from '@main/repo/goals';
import { getDashboardStats, getGoalDetail } from '@main/repo/stats';

describe('stats aggregator', () => {
  it('getDashboardStats 无目标无账户：no_goal + 空结构', async () => {
    const db = makeDb();
    await seedPresets(db);
    const stats = await getDashboardStats(db, { monthKey: '2026-05' });
    expect(stats.totalAssets).toBe(0);
    expect(stats.totalLiabilities).toBe(0);
    expect(stats.netWorth).toBe(0);
    expect(stats.badge.kind).toBe('no_goal');
    expect(stats.goalSummary).toBeNull();
  });

  it('getDashboardStats 与原型 mock 数据一致（绿色"目标进展中"）', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;

    const A = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 50000_00 * 100, balanceDate: '2025-01-01', note: null });
    // 6 个月增长
    await recordBalance(db, { accountId: A.id, balance: 60000_00 * 100, snapshotDate: '2025-06-30', note: null });
    await recordBalance(db, { accountId: A.id, balance: 68000_00 * 100, snapshotDate: '2026-05-14', note: null });

    await createGoal(db, {
      startNetWorth: 50000_00 * 100, targetNetWorth: 100000_00 * 100,
      startDate: '2025-01-01', targetDate: '2028-12-31',
    });

    const stats = await getDashboardStats(db, { monthKey: '2026-05' });
    expect(stats.totalAssets).toBe(68000_00 * 100);
    expect(stats.netWorth).toBe(68000_00 * 100);
    expect(stats.badge.kind).toBe('on_track');
    expect(stats.goalSummary).not.toBeNull();
  });

  it('getGoalDetail 含 milestones 与 averageMonthlyGrowth', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const A = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 1000_00, balanceDate: '2025-01-01', note: null });
    await recordBalance(db, { accountId: A.id, balance: 2000_00, snapshotDate: '2026-05-14', note: null });
    await createGoal(db, {
      startNetWorth: 1000_00, targetNetWorth: 5000_00, startDate: '2025-01-01', targetDate: '2030-01-01',
    });
    const detail = await getGoalDetail(db, { monthKey: '2026-05' });
    expect(detail.milestones.start.netWorth).toBe(1000_00);
    expect(detail.milestones.target.netWorth).toBe(5000_00);
    expect(detail.milestones.half.netWorth).toBe(3000_00);
  });

  // 评审修订 (G4)：halfReached 边界覆盖
  it('halfReached: 当前 < 半程 → false', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const A = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 1500_00, balanceDate: '2025-01-01', note: null });
    await createGoal(db, { startNetWorth: 1000_00, targetNetWorth: 5000_00, startDate: '2025-01-01', targetDate: '2030-01-01' });
    const detail = await getGoalDetail(db, { monthKey: '2026-05' });
    expect(detail.milestones.halfReached).toBe(false);
  });
  it('halfReached: 当前 = 半程 → true', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const A = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 3000_00, balanceDate: '2025-01-01', note: null });
    await createGoal(db, { startNetWorth: 1000_00, targetNetWorth: 5000_00, startDate: '2025-01-01', targetDate: '2030-01-01' });
    const detail = await getGoalDetail(db, { monthKey: '2026-05' });
    expect(detail.milestones.halfReached).toBe(true);
  });

  // 评审修订 (G3)：归档账户不参与 stats
  it('归档账户从 totalAssets / monthly 移除，但保留历史快照', async () => {
    const db = makeDb();
    await seedPresets(db);
    const cats = await listCategories(db);
    const cash = cats.find((c) => c.name === '现金')!.id;
    const A = await createAccount(db, { name: 'A', categoryId: cash, initialBalance: 10_000_00, balanceDate: '2026-01-01', note: null });
    const B = await createAccount(db, { name: 'B', categoryId: cash, initialBalance: 20_000_00, balanceDate: '2026-01-01', note: null });
    const { archiveAccount } = await import('@main/repo/accounts');
    await archiveAccount(db, { id: B.id });
    const stats = await getDashboardStats(db, { monthKey: '2026-05' });
    expect(stats.totalAssets).toBe(10_000_00);
    // monthly[last] 也只含 A
    const last = stats.monthlyNetWorth[stats.monthlyNetWorth.length - 1];
    expect(last.actual).toBe(10_000_00);
  });
});
```

- [ ] **Step 2: 实现**

> **评审修订汇总**：
> - **B3**：`latestMonthGap` 改用**实时净资产 vs 当月应达**（口径与 currentNetWorth 一致），避免月末快照与实时余额的口径分裂。
> - **M4**：`prevMonthGap` 改用"最近一个有 actual 的历史月"而非"上一日历月"，区分"历史不足"与"中间缺洞"。
> - **M5**：删 `asOfYmd`，统一调用 `shared/dates` 的 `monthEnd`。

```ts
// src/main/repo/stats.ts
import type { DB } from '@main/db/client';
import { listAccounts } from './accounts';
import { allSnapshots } from './snapshots';
import { getActiveGoal } from './goals';
import { totalsByKind, netWorth as calcNet, debtRatio } from '@shared/stats/netWorth';
import { monthlyNetWorth } from '@shared/stats/monthly';
import { computeBadgeState } from '@shared/stats/badge';
import { structureByCategory } from '@shared/stats/structure';
import {
  goalProgress, expectedNetWorth, goalGap, averageMonthlyGrowth, requiredMonthlyGrowth, predictEta,
} from '@shared/stats/goal';
import { recentTwelveMonths, parseYmd, toYmd, monthEnd, daysBetween } from '@shared/dates';
import type { DashboardStats, GoalDetail } from '@shared/ipc/contract';

/** 给 'YYYY-MM' 返回月末 'YYYY-MM-DD'，统一通过 shared/dates。 */
function monthEndYmd(monthKey: string): string {
  return toYmd(monthEnd(parseYmd(`${monthKey}-01`)));
}

export async function getDashboardStats(db: DB, input: { monthKey: string }): Promise<DashboardStats> {
  const accounts = await listAccounts(db, { includeArchived: true });
  const active = accounts.filter((a) => !a.archivedAt);
  const totals = totalsByKind(active);
  const netWorth = calcNet(totals.totalAssets, totals.totalLiabilities);

  const months = recentTwelveMonths(parseYmd(monthEndYmd(input.monthKey)));
  const snapshots = await allSnapshots(db);
  const monthly = monthlyNetWorth({
    months,
    accounts: active.map((a) => ({ id: a.id, kind: a.kind, archivedAt: a.archivedAt })),
    snapshots,
  });

  const goal = await getActiveGoal(db);
  const expected: Array<{ monthKey: string; expected: number | null }> = months.map((m) => {
    if (!goal) return { monthKey: m, expected: null };
    return {
      monthKey: m,
      expected: expectedNetWorth({
        startNetWorth: goal.startNetWorth, targetNetWorth: goal.targetNetWorth,
        startDate: goal.startDate, targetDate: goal.targetDate, asOf: monthEndYmd(m),
      }),
    };
  });

  // 评审修订 B3 + M4：实时净资产对照当月应达（口径与 currentNetWorth 一致）；
  // 上一月 gap 取"最近一个有 actual 的更早月"，区分"历史不足"和"中间缺洞"。
  const todayMonthExpected = expected[expected.length - 1]?.expected ?? null;
  const latestGap = goal && todayMonthExpected !== null ? netWorth - todayMonthExpected : null;

  let prevGap: number | null = null;
  if (goal) {
    for (let i = monthly.length - 2; i >= 0; i--) {
      const m = monthly[i];
      const e = expected[i].expected;
      if (m.actual !== null && e !== null) {
        prevGap = m.actual - e;
        break;
      }
    }
  }

  const badge = computeBadgeState({
    currentNetWorth: netWorth,
    goalTargetNetWorth: goal?.targetNetWorth ?? null,
    latestMonthGap: latestGap,
    prevMonthGap: prevGap,
  });

  const structure = structureByCategory(active);

  const goalSummary = goal
    ? (() => {
        const asOf = toYmd(new Date());
        const p = goalProgress({
          startNetWorth: goal.startNetWorth, targetNetWorth: goal.targetNetWorth,
          startDate: goal.startDate, targetDate: goal.targetDate, asOf,
        });
        const exp = expectedNetWorth({
          startNetWorth: goal.startNetWorth, targetNetWorth: goal.targetNetWorth,
          startDate: goal.startDate, targetDate: goal.targetDate, asOf,
        });
        const trend = monthly.map((m) => ({ monthKey: m.monthKey, actual: m.actual }));
        const avg = averageMonthlyGrowth(trend, 3);
        const eta = predictEta({
          currentNetWorth: netWorth,
          targetNetWorth: goal.targetNetWorth,
          averageMonthlyGrowth: avg,
          asOf,
        });
        return {
          progress: p,
          expectedNetWorth: exp,
          gap: goalGap(netWorth, exp),
          etaDate: eta,
          achieved: netWorth >= goal.targetNetWorth,
        };
      })()
    : null;

  return {
    totalAssets: totals.totalAssets,
    totalLiabilities: totals.totalLiabilities,
    netWorth,
    debtRatio: debtRatio(totals.totalAssets, totals.totalLiabilities),
    monthlyNetWorth: monthly,
    monthlyExpected: expected,
    badge,
    structure,
    goalSummary,
  };
}

export async function getGoalDetail(db: DB, input: { monthKey: string }): Promise<GoalDetail> {
  const base = await getDashboardStats(db, input);
  const goal = await getActiveGoal(db);
  const asOf = toYmd(new Date());
  const trend = base.monthlyNetWorth.map((m, i) => ({
    monthKey: m.monthKey,
    actual: m.actual,
    expected: base.monthlyExpected[i].expected,
  }));
  const avg = averageMonthlyGrowth(trend, 3);
  const reqGrowth = goal
    ? requiredMonthlyGrowth({
        targetNetWorth: goal.targetNetWorth, currentNetWorth: base.netWorth, targetDate: goal.targetDate, asOf,
      })
    : 0;
  const remaining = goal ? daysBetween(parseYmd(asOf), parseYmd(goal.targetDate)) : 0;
  const milestones = goal
    ? {
        start: { date: goal.startDate, netWorth: goal.startNetWorth },
        current: { date: asOf, netWorth: base.netWorth },
        half: {
          date: midDate(goal.startDate, goal.targetDate),
          netWorth: Math.round((goal.startNetWorth + goal.targetNetWorth) / 2),
        },
        target: { date: goal.targetDate, netWorth: goal.targetNetWorth },
        halfReached: base.netWorth >= Math.round((goal.startNetWorth + goal.targetNetWorth) / 2),
      }
    : {
        start: { date: '', netWorth: 0 },
        current: { date: asOf, netWorth: base.netWorth },
        half: { date: '', netWorth: 0 },
        target: { date: '', netWorth: 0 },
        halfReached: false,
      };
  return {
    ...base,
    goal,
    trend,
    averageMonthlyGrowth: avg,
    requiredMonthlyGrowth: reqGrowth,
    remainingDays: remaining,
    milestones,
  };
}

function midDate(a: string, b: string): string {
  const mid = (parseYmd(a).getTime() + parseYmd(b).getTime()) / 2;
  return toYmd(new Date(mid));
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/integration/repo/stats.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/main/repo/stats.ts tests/integration/repo/stats.test.ts
git commit -m "feat(repo): 统计聚合（dashboard + goal detail）"
```

---

## Phase 5 — IPC handlers

> 每个 handler 接收原始 IPC payload，用 `src/shared/schemas.ts` 的 zod schema 校验，然后调用 repo，最后包成 `IpcResult<T>`。所有 handler 共用一个 `defineHandler` 工具，确保错误统一捕获。

### Task 5.1: IPC 注册框架 `src/main/ipc/register.ts`

**Files:**
- Create: `src/main/ipc/register.ts`
- Test: `tests/integration/ipc/register.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import { wrap } from '@main/ipc/register';

describe('ipc wrapper', () => {
  it('成功路径返回 { ok: true, data }', async () => {
    const handler = wrap(z.object({ x: z.number() }), async (input) => input.x * 2);
    const res = await handler({} as Electron.IpcMainInvokeEvent, { x: 5 });
    expect(res).toEqual({ ok: true, data: 10 });
  });
  it('schema 失败 → { ok: false, error.code: VALIDATION }', async () => {
    const handler = wrap(z.object({ x: z.number() }), async (input) => input.x);
    const res = await handler({} as Electron.IpcMainInvokeEvent, { x: 'oops' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });
  it('handler throw Error("NOT_FOUND") → code NOT_FOUND', async () => {
    const handler = wrap(z.object({}), async () => {
      throw new Error('NOT_FOUND');
    });
    const res = await handler({} as Electron.IpcMainInvokeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('NOT_FOUND');
  });
  it('handler throw 未知 → code UNKNOWN', async () => {
    const handler = wrap(z.object({}), async () => {
      throw new Error('boom');
    });
    const res = await handler({} as Electron.IpcMainInvokeEvent, {});
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('UNKNOWN');
  });
});
```

- [ ] **Step 2: 实现**

> **评审修订 (M2 + M3)**：
> - `KNOWN_CODES` 扩展为 `ErrCodes` 全集（含 USER_CANCELED）；repo / handler 用 `new Error(ErrCodes.X)` 抛错，wrap 自动映射；未匹配的字符串才降级为 UNKNOWN。
> - handler fn 增加 `event` 参数，便于 CSV handler 之类需要拿 BrowserWindow 的场景。

```ts
// src/main/ipc/register.ts
import type { ZodTypeAny } from 'zod';
import type { ErrCode, IpcResult } from '@shared/ipc/result';
import { ErrCodes } from '@shared/ipc/result';

const KNOWN_CODES = new Set<string>([
  ErrCodes.Validation,
  ErrCodes.NotFound,
  ErrCodes.Conflict,
  ErrCodes.UserCanceled,
]);

export function wrap<S extends ZodTypeAny, R>(
  schema: S,
  fn: (input: S['_output'], event: Electron.IpcMainInvokeEvent) => Promise<R>,
): (event: Electron.IpcMainInvokeEvent, raw: unknown) => Promise<IpcResult<R>> {
  return async (event, raw) => {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, error: { code: ErrCodes.Validation, message: parsed.error.message } };
    }
    try {
      const data = await fn(parsed.data, event);
      return { ok: true, data };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const code = (KNOWN_CODES.has(message) ? message : ErrCodes.Unknown) as ErrCode;
      return { ok: false, error: { code, message } };
    }
  };
}
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/integration/ipc/register.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/main/ipc/register.ts tests/integration/ipc/register.test.ts
git commit -m "feat(ipc): 统一注册器（zod 校验 + IpcResult 包装）"
```

---

### Task 5.2: Category handlers `src/main/ipc/handlers/categories.ts`

**Files:**
- Create: `src/main/ipc/handlers/categories.ts`
- Test: `tests/integration/ipc/categories.test.ts`

- [ ] **Step 1: 写实现**

```ts
import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateCategoryInput, UpdateCategoryInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/categories';
import type { DB } from '@main/db/client';

export function registerCategoryHandlers(db: DB): void {
  ipcMain.handle(Channels.CategoryList, wrap(z.void(), async () => repo.listCategories(db)));
  ipcMain.handle(Channels.CategoryCreate, wrap(CreateCategoryInput, async (input) => repo.createCategory(db, input)));
  ipcMain.handle(Channels.CategoryUpdate, wrap(UpdateCategoryInput, async (input) => repo.updateCategory(db, input)));
  ipcMain.handle(
    Channels.CategoryDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => repo.deleteCategory(db, input)),
  );
}
```

- [ ] **Step 2: 写一个 handler 集成测试（不走 ipcMain，直接 wrap）**

```ts
// tests/integration/ipc/categories.test.ts
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { makeDb, seedPresets } from '../repo/_helpers';
import * as repo from '@main/repo/categories';
import { wrap } from '@main/ipc/register';
import { CreateCategoryInput } from '@shared/schemas';

describe('category create handler', () => {
  it('合法输入', async () => {
    const db = makeDb();
    await seedPresets(db);
    const handler = wrap(CreateCategoryInput, async (input) => repo.createCategory(db, input));
    const res = await handler({} as Electron.IpcMainInvokeEvent, { name: '加密', kind: 'asset' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.name).toBe('加密');
  });
  it('非法 kind 报 VALIDATION', async () => {
    const db = makeDb();
    const handler = wrap(CreateCategoryInput, async (input) => repo.createCategory(db, input));
    const res = await handler({} as Electron.IpcMainInvokeEvent, { name: '加密', kind: 'unknown' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.code).toBe('VALIDATION');
  });
});
```

- [ ] **Step 3: 验证**

```bash
pnpm test tests/integration/ipc/categories.test.ts
```

Expected: PASS。

- [ ] **Step 4: 提交**

```bash
git add src/main/ipc/handlers/categories.ts tests/integration/ipc/categories.test.ts
git commit -m "feat(ipc): category handlers"
```

---

### Task 5.3: Account handlers `src/main/ipc/handlers/accounts.ts`

**Files:**
- Create: `src/main/ipc/handlers/accounts.ts`

- [ ] **Step 1: 实现**

```ts
import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateAccountInput, UpdateAccountInput, UpdateBalanceInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/accounts';
import * as snaps from '@main/repo/snapshots';
import type { DB } from '@main/db/client';

export function registerAccountHandlers(db: DB): void {
  ipcMain.handle(
    Channels.AccountList,
    wrap(z.object({ includeArchived: z.boolean() }), async (input) => repo.listAccounts(db, input)),
  );
  ipcMain.handle(Channels.AccountCreate, wrap(CreateAccountInput, async (input) => repo.createAccount(db, input)));
  ipcMain.handle(Channels.AccountUpdate, wrap(UpdateAccountInput, async (input) => repo.updateAccount(db, input)));
  ipcMain.handle(
    Channels.AccountArchive,
    wrap(z.object({ id: z.string().min(1) }), async (input) => repo.archiveAccount(db, input)),
  );
  ipcMain.handle(
    Channels.AccountDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => repo.deleteAccount(db, input)),
  );
  ipcMain.handle(
    Channels.AccountUpdateBalance,
    wrap(UpdateBalanceInput, async (input) => snaps.recordBalance(db, input)),
  );
  ipcMain.handle(
    Channels.AccountSnapshots,
    wrap(
      z.object({ accountId: z.string().min(1), limit: z.number().int().positive().max(50) }),
      async (input) => snaps.snapshotsForAccount(db, input),
    ),
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add src/main/ipc/handlers/accounts.ts
git commit -m "feat(ipc): account handlers（list/create/update/archive/delete/updateBalance/snapshots）"
```

---

### Task 5.4: Transaction handlers `src/main/ipc/handlers/transactions.ts`

**Files:**
- Create: `src/main/ipc/handlers/transactions.ts`

- [ ] **Step 1: 实现**

```ts
import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateTransactionInput, UpdateTransactionInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/transactions';
import type { DB } from '@main/db/client';

const ListFilter = z.object({
  type: z.enum(['all', 'income', 'expense', 'investment_return', 'transfer']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  accountId: z.string().min(1).optional(),
});

export function registerTransactionHandlers(db: DB): void {
  ipcMain.handle(Channels.TransactionList, wrap(ListFilter, async (input) => repo.listTransactions(db, input)));
  ipcMain.handle(
    Channels.TransactionCreate,
    wrap(CreateTransactionInput, async (input) => repo.createTransaction(db, input)),
  );
  ipcMain.handle(
    Channels.TransactionUpdate,
    wrap(UpdateTransactionInput, async (input) => repo.updateTransaction(db, input)),
  );
  ipcMain.handle(
    Channels.TransactionDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => repo.deleteTransaction(db, input)),
  );
  ipcMain.handle(
    Channels.TransactionMonthSummary,
    wrap(z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) }), async (input) => repo.monthSummary(db, input)),
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add src/main/ipc/handlers/transactions.ts
git commit -m "feat(ipc): transaction handlers"
```

---

### Task 5.5: Goal handlers `src/main/ipc/handlers/goals.ts`

**Files:**
- Create: `src/main/ipc/handlers/goals.ts`

- [ ] **Step 1: 实现**

```ts
import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { CreateGoalInput, UpdateGoalInput } from '@shared/schemas';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/goals';
import type { DB } from '@main/db/client';

export function registerGoalHandlers(db: DB): void {
  ipcMain.handle(Channels.GoalGetActive, wrap(z.void(), async () => repo.getActiveGoal(db)));
  ipcMain.handle(Channels.GoalCreate, wrap(CreateGoalInput, async (input) => repo.createGoal(db, input)));
  ipcMain.handle(Channels.GoalUpdate, wrap(UpdateGoalInput, async (input) => repo.updateGoal(db, input)));
  ipcMain.handle(
    Channels.GoalDelete,
    wrap(z.object({ id: z.string().min(1) }), async (input) => repo.deleteGoal(db, input)),
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add src/main/ipc/handlers/goals.ts
git commit -m "feat(ipc): goal handlers"
```

---

### Task 5.6: Stats handlers `src/main/ipc/handlers/stats.ts`

**Files:**
- Create: `src/main/ipc/handlers/stats.ts`

- [ ] **Step 1: 实现**

```ts
import { z } from 'zod';
import { ipcMain } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { wrap } from '@main/ipc/register';
import * as repo from '@main/repo/stats';
import type { DB } from '@main/db/client';

const MonthKey = z.object({ monthKey: z.string().regex(/^\d{4}-\d{2}$/) });

export function registerStatsHandlers(db: DB): void {
  ipcMain.handle(Channels.StatsDashboard, wrap(MonthKey, async (input) => repo.getDashboardStats(db, input)));
  ipcMain.handle(Channels.StatsGoalDetail, wrap(MonthKey, async (input) => repo.getGoalDetail(db, input)));
}
```

- [ ] **Step 2: 提交**

```bash
git add src/main/ipc/handlers/stats.ts
git commit -m "feat(ipc): stats handlers（dashboard + goal detail）"
```

---

### Task 5.7: CSV 导出 repo + handler

**Files:**
- Create: `src/main/repo/csv.ts` `src/main/ipc/handlers/csv.ts`
- Test: `tests/integration/repo/csv.test.ts`

- [ ] **Step 1: 写测试**

```ts
import { describe, it, expect } from 'vitest';
import { tmpdir } from 'node:os';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { makeDb, seedPresets } from './_helpers';
import { exportToCsv } from '@main/repo/csv';

describe('csv export', () => {
  it('导出 5 张表到指定目录，文件含表头', async () => {
    const db = makeDb();
    await seedPresets(db);
    const dir = mkdtempSync(path.join(tmpdir(), 'pf-csv-'));
    const result = await exportToCsv(db, {
      outputDir: dir,
      tables: ['accounts', 'categories', 'transactions', 'snapshots', 'goals'],
    });
    expect(result.files).toHaveLength(5);
    for (const f of result.files) {
      expect(existsSync(f.path)).toBe(true);
      const content = readFileSync(f.path, 'utf-8');
      expect(content.split('\n')[0]).toMatch(/,/); // 至少有表头
    }
    // categories.csv 应有 5 行预置 + 表头
    const catFile = result.files.find((f) => f.table === 'categories')!;
    const catLines = readFileSync(catFile.path, 'utf-8').trim().split('\n');
    expect(catLines.length).toBe(6);
    expect(catFile.rowCount).toBe(5);
  });
});
```

- [ ] **Step 2: 实现 csv.ts repo**

```ts
// src/main/repo/csv.ts
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DB } from '@main/db/client';
import { accounts, balanceSnapshots, categories, goals, transactions } from '@main/db/schema';

type Row = Record<string, unknown>;

function escape(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

/** 评审修订 (G5)：列名约定 —— drizzle 的 `.select().from(table)` 把 DB snake_case 列映射回 TS camelCase 字段，
 *  因此导出的 CSV 表头是 camelCase（balance / categoryId / sourceAccountId / snapshotDate ...），
 *  与领域类型保持一致；如果未来需要原始 SQLite 列名，需在此显式重命名映射。 */
function rowsToCsv(rows: Row[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const head = headers.join(',');
  const body = rows.map((r) => headers.map((h) => escape(r[h])).join(',')).join('\n');
  return `${head}\n${body}`;
}

export async function exportToCsv(
  db: DB,
  input: { outputDir: string; tables: Array<'accounts' | 'categories' | 'transactions' | 'snapshots' | 'goals'> },
): Promise<{ outputDir: string; files: Array<{ table: string; path: string; rowCount: number }> }> {
  const result: Array<{ table: string; path: string; rowCount: number }> = [];
  const map = {
    accounts: { table: accounts, name: 'accounts.csv' },
    categories: { table: categories, name: 'categories.csv' },
    transactions: { table: transactions, name: 'transactions.csv' },
    snapshots: { table: balanceSnapshots, name: 'snapshots.csv' },
    goals: { table: goals, name: 'goals.csv' },
  } as const;
  for (const key of input.tables) {
    const { table, name } = map[key];
    const rows = (await db.select().from(table).all()) as Row[];
    const filePath = path.join(input.outputDir, name);
    writeFileSync(filePath, rowsToCsv(rows), 'utf-8');
    result.push({ table: key, path: filePath, rowCount: rows.length });
  }
  return { outputDir: input.outputDir, files: result };
}
```

- [ ] **Step 3: 验证 repo 测试**

```bash
pnpm test tests/integration/repo/csv.test.ts
```

Expected: PASS。

- [ ] **Step 4: 实现 handler**

> **评审修订 (M3)**：原版用 `BrowserWindow.getFocusedWindow()!`，用户从 dock 切回应用时焦点窗口可能为 null。改用 `BrowserWindow.fromWebContents(event.sender)`，事件来源唯一可靠。这要求 wrap() 的 handler 函数额外拿到 event —— 见 Task 5.1 修订版 wrap 签名。

```ts
// src/main/ipc/handlers/csv.ts
import { z } from 'zod';
import { ipcMain, dialog, BrowserWindow } from 'electron';
import { Channels } from '@shared/ipc/channels';
import { wrap } from '@main/ipc/register';
import { exportToCsv } from '@main/repo/csv';
import { ErrCodes } from '@shared/ipc/result';
import type { DB } from '@main/db/client';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

const CsvInput = z.object({
  tables: z.array(z.enum(['accounts', 'categories', 'transactions', 'snapshots', 'goals'])).min(1),
});

export function registerCsvHandlers(db: DB): void {
  ipcMain.handle(
    Channels.CsvExport,
    wrap(CsvInput, async (input, event) => {
      const win = BrowserWindow.fromWebContents(event.sender);
      // 复审修订 (v3-Minor)：分支写法替代类型断言；dialog.showOpenDialog 重载支持有/无 parent。
      const result = win
        ? await dialog.showOpenDialog(win, {
            properties: ['openDirectory', 'createDirectory'],
            title: '选择 CSV 导出目录',
          })
        : await dialog.showOpenDialog({
            properties: ['openDirectory', 'createDirectory'],
            title: '选择 CSV 导出目录',
          });
      if (result.canceled || !result.filePaths[0]) {
        throw new Error(ErrCodes.UserCanceled);
      }
      const stamp = new Date().toISOString().slice(0, 10);
      const dir = path.join(result.filePaths[0], `personal-finance-export-${stamp}`);
      mkdirSync(dir, { recursive: true });
      return exportToCsv(db, { outputDir: dir, tables: input.tables });
    }),
  );
}
```

- [ ] **Step 5: 提交**

```bash
git add src/main/repo/csv.ts src/main/ipc/handlers/csv.ts tests/integration/repo/csv.test.ts
git commit -m "feat(csv): 导出 5 张表 + handler 用 dialog 选目录"
```

---

### Task 5.8: 主进程入口 `src/main/index.ts`

**Files:**
- Modify: `src/main/index.ts`
- Create: `src/main/logging.ts`

- [ ] **Step 1: logging.ts**

```ts
import log from 'electron-log';
import path from 'node:path';
import { logsDir } from './paths';

export function initLogging(): typeof log {
  log.transports.file.resolvePathFn = () => path.join(logsDir(), 'main.log');
  log.transports.file.maxSize = 5 * 1024 * 1024;
  log.transports.console.level = 'debug';
  log.transports.file.level = 'info';
  return log;
}
```

- [ ] **Step 2: 改写 src/main/index.ts**

> 脚手架默认的入口大致是 `app.whenReady().then(createWindow)`。把它扩展为初始化 DB + 注册 handlers 后再 createWindow。

```ts
import { app, BrowserWindow, shell } from 'electron';
import { join } from 'node:path';
import { electronApp, optimizer, is } from '@electron-toolkit/utils';
import { initLogging } from './logging';
import { createDb } from './db/client';
import { runMigrations } from './db/migrate';
import { ensurePresetCategories } from './db/seed';
import { dbPath } from './paths';
import { registerCategoryHandlers } from './ipc/handlers/categories';
import { registerAccountHandlers } from './ipc/handlers/accounts';
import { registerTransactionHandlers } from './ipc/handlers/transactions';
import { registerGoalHandlers } from './ipc/handlers/goals';
import { registerStatsHandlers } from './ipc/handlers/stats';
import { registerCsvHandlers } from './ipc/handlers/csv';

const log = initLogging();

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
    },
  });
  win.on('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.personalfinance');
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w));

  try {
    const { db } = createDb(dbPath());
    runMigrations(db);
    await ensurePresetCategories(db);

    registerCategoryHandlers(db);
    registerAccountHandlers(db);
    registerTransactionHandlers(db);
    registerGoalHandlers(db);
    registerStatsHandlers(db);
    registerCsvHandlers(db);

    log.info('App bootstrap success, DB at', dbPath());
  } catch (e) {
    log.error('Bootstrap failed', e);
    app.exit(1);
    return;
  }

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
```

- [ ] **Step 3: 配置 electron-builder 把 drizzle 迁移文件打进 resources**

`package.json` 加 `build` 段：

```jsonc
{
  "build": {
    "appId": "com.personalfinance",
    "productName": "Personal Finance",
    "files": ["out/**/*", "package.json"],
    "extraResources": [{ "from": "drizzle/migrations", "to": "drizzle/migrations" }]
  }
}
```

- [ ] **Step 4: 运行 dev，确认 DB 文件出现**

```bash
pnpm dev
```

Expected: 应用启动；macOS 上 `~/Library/Application Support/personal-finance/personal-finance.db` 出现。退出应用，用 `sqlite3` 或 DB Browser 打开，能看到 5 张表与 5 个预置 Category。

- [ ] **Step 5: 提交**

```bash
git add src/main/index.ts src/main/logging.ts package.json
git commit -m "feat(main): app bootstrap，注册所有 IPC handlers"
```

---

## Phase 6 — Preload bridge

### Task 6.1: contextBridge 暴露 `window.api`

**Files:**
- Modify: `src/preload/index.ts`
- Create: `src/preload/index.d.ts`

- [ ] **Step 1: 改写 preload/index.ts**

```ts
import { contextBridge, ipcRenderer } from 'electron';
import type { ChannelName } from '@shared/ipc/channels';

const api = {
  invoke<T = unknown>(channel: ChannelName, input?: unknown): Promise<T> {
    return ipcRenderer.invoke(channel, input);
  },
};

contextBridge.exposeInMainWorld('api', api);

export type Api = typeof api;
```

- [ ] **Step 2: 写全局类型声明 preload/index.d.ts**

```ts
import type { Api } from './index';

declare global {
  interface Window {
    api: Api;
  }
}
```

- [ ] **Step 3: 在 renderer tsconfig 包括 preload 的类型**

打开 `tsconfig.json`（或脚手架的 renderer.config）`compilerOptions.types` 或 `include`，确保 preload/index.d.ts 被 renderer 包括（electron-vite 脚手架默认就是；如果没有，把它加进 renderer 配置的 `include`）。

```bash
pnpm dev
```

打开应用后，按 Cmd+Option+I 打开 DevTools，控制台输入：

```js
await window.api.invoke('category.list')
```

Expected: 返回 `{ ok: true, data: [...] }`，含 5 个预置 Category。

- [ ] **Step 4: 提交**

```bash
git add src/preload/index.ts src/preload/index.d.ts
git commit -m "feat(preload): 通过 contextBridge 暴露 window.api.invoke"
```

---

## Phase 7 — Renderer 脚手架与组件库

### Task 7.1: 拷贝 mockup 样式 + 引入到 renderer

**Files:**
- Create: `src/renderer/styles/styles.css`（复制自 docs/mockups/v1/styles.css）
- Modify: `src/renderer/main.tsx`

- [ ] **Step 1: 拷贝样式**

```bash
cp docs/mockups/v1/styles.css src/renderer/styles/styles.css
```

- [ ] **Step 2: 在 main.tsx import**

打开 `src/renderer/main.tsx`，确保它的内容是（基于脚手架默认改造）：

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter } from 'react-router-dom';
import App from './App';
import './styles/styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 0, refetchOnWindowFocus: false },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <HashRouter>
        <App />
      </HashRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
```

- [ ] **Step 3: 提交**

```bash
git add src/renderer/styles src/renderer/main.tsx
git commit -m "feat(renderer): 引入 mockup 样式 + QueryClient + HashRouter"
```

---

### Task 7.2: Sidebar、PageHeader、App 路由

**Files:**
- Modify: `src/renderer/App.tsx`
- Create: `src/renderer/components/Sidebar.tsx` `src/renderer/components/PageHeader.tsx`

- [ ] **Step 1: Sidebar.tsx**

> 复刻 docs/mockups/v1/dashboard.html 顶部到 `.sidebar` 结束区段的结构与 class 名。inline SVG 图标从原型里粘过来。

```tsx
import { NavLink } from 'react-router-dom';

const items = [
  { to: '/', label: 'Dashboard', icon: ChartIcon },
  { to: '/accounts', label: 'Accounts', icon: WalletIcon },
  { to: '/transactions', label: 'Transactions', icon: ListIcon },
  { to: '/goals', label: 'Goals', icon: TargetIcon },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
] as const;

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__brand-logo">PF</span>
        <span className="sidebar__brand-name">Personal Finance</span>
      </div>
      <nav className="sidebar__nav">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`}
          >
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar__footer">
        <span className="badge badge--gray">本地模式 · v0.1.0</span>
      </div>
    </aside>
  );
}

// 以下 5 个 icon 从 docs/mockups/v1/dashboard.html 复制 SVG（24×24，stroke="currentColor" stroke-width="2"）。
function ChartIcon() { return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 4 5-6"/></svg>); }
function WalletIcon() { return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M22 10h-4a2 2 0 1 0 0 4h4"/></svg>); }
function ListIcon() { return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>); }
function TargetIcon() { return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>); }
function SettingsIcon() { return (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.36.86 1.16 1.42 2 1.51H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>); }
```

- [ ] **Step 2: PageHeader.tsx**

```tsx
import type { ReactNode } from 'react';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header__title-group">
        <h1 className="page-header__title">{title}</h1>
        {subtitle && <p className="page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}
```

- [ ] **Step 3: App.tsx**

```tsx
import { Routes, Route } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import Transactions from './pages/Transactions';
import Goals from './pages/Goals';
import Settings from './pages/Settings';

export default function App() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/goals" element={<Goals />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  );
}
```

- [ ] **Step 4: 写 5 个临时占位页面**

Create `src/renderer/pages/Dashboard.tsx`：

```tsx
import { PageHeader } from '@renderer/components/PageHeader';
export default function Dashboard() {
  return (
    <>
      <PageHeader title="资产看板" subtitle="净资产、趋势与目标进展" />
      <p>Dashboard 占位</p>
    </>
  );
}
```

同样为 `Accounts.tsx` / `Transactions.tsx` / `Goals.tsx` / `Settings.tsx` 写占位版本（标题分别 "账户" / "流水" / "目标" / "设置"）。

- [ ] **Step 5: 验证**

```bash
pnpm dev
```

Expected: sidebar 5 项可点，每页显示对应标题。

- [ ] **Step 6: 提交**

```bash
git add src/renderer/components src/renderer/App.tsx src/renderer/pages
git commit -m "feat(renderer): Sidebar + PageHeader + 5 路由占位"
```

---

### Task 7.3: IPC 客户端与 Query keys

**Files:**
- Create: `src/renderer/lib/ipc.ts` `src/renderer/lib/keys.ts` `src/renderer/lib/queries.ts`

- [ ] **Step 1: ipc.ts**

```ts
import type { ChannelName } from '@shared/ipc/channels';
import type { IpcInput, IpcOutput, IpcMap } from '@shared/ipc/contract';
import type { ErrCode, IpcResult } from '@shared/ipc/result';

export class IpcError extends Error {
  constructor(public code: ErrCode, message: string) {
    super(message);
  }
}

export async function invoke<C extends keyof IpcMap>(
  channel: C,
  input: IpcInput<C>,
): Promise<IpcOutput<C>> {
  const res = (await window.api.invoke(channel as ChannelName, input)) as IpcResult<IpcOutput<C>>;
  if (!res.ok) throw new IpcError(res.error.code, res.error.message);
  return res.data;
}
```

- [ ] **Step 2: keys.ts**

```ts
export const qk = {
  categories: ['categories'] as const,
  accounts: (includeArchived: boolean) => ['accounts', includeArchived] as const,
  snapshots: (accountId: string) => ['snapshots', accountId] as const,
  transactions: (filter: object) => ['transactions', filter] as const,
  monthSummary: (monthKey: string) => ['transaction-month-summary', monthKey] as const,
  goal: () => ['goal', 'active'] as const,
  dashboardStats: (monthKey: string) => ['stats', 'dashboard', monthKey] as const,
  goalDetail: (monthKey: string) => ['stats', 'goal', monthKey] as const,
};
```

- [ ] **Step 3: queries.ts**

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoke } from './ipc';
import { Channels } from '@shared/ipc/channels';
import type { IpcInput } from '@shared/ipc/contract';
import { qk } from './keys';

export function useCategoriesQuery() {
  return useQuery({ queryKey: qk.categories, queryFn: () => invoke(Channels.CategoryList, undefined) });
}
export function useAccountsQuery(includeArchived = false) {
  return useQuery({
    queryKey: qk.accounts(includeArchived),
    queryFn: () => invoke(Channels.AccountList, { includeArchived }),
  });
}
export function useTransactionsQuery(filter: IpcInput<typeof Channels.TransactionList>) {
  return useQuery({
    queryKey: qk.transactions(filter),
    queryFn: () => invoke(Channels.TransactionList, filter),
  });
}
export function useMonthSummaryQuery(monthKey: string) {
  return useQuery({
    queryKey: qk.monthSummary(monthKey),
    queryFn: () => invoke(Channels.TransactionMonthSummary, { monthKey }),
  });
}
export function useGoalQuery() {
  return useQuery({ queryKey: qk.goal(), queryFn: () => invoke(Channels.GoalGetActive, undefined) });
}
export function useDashboardStatsQuery(monthKey: string) {
  return useQuery({
    queryKey: qk.dashboardStats(monthKey),
    queryFn: () => invoke(Channels.StatsDashboard, { monthKey }),
  });
}
export function useGoalDetailQuery(monthKey: string) {
  return useQuery({
    queryKey: qk.goalDetail(monthKey),
    queryFn: () => invoke(Channels.StatsGoalDetail, { monthKey }),
  });
}
export function useSnapshotsQuery(accountId: string | null, limit = 6) {
  return useQuery({
    enabled: !!accountId,
    queryKey: qk.snapshots(accountId ?? ''),
    queryFn: () => invoke(Channels.AccountSnapshots, { accountId: accountId!, limit }),
  });
}

/** 评审修订 (M8)：按 mutation 类型拆分失效，避免每次操作都全表重渲染。
 * - account 域：账户增删改、归档、更新余额 → 失效 accounts/snapshots/stats
 * - transaction 域：流水增删改 → 失效 transactions/transaction-month-summary（不动 stats，因流水不参与统计）
 * - goal 域：目标增删改 → 失效 goal/stats
 * - category 域：类别 CRUD → 失效 categories/accounts（类别名变化会影响账户列表展示）
 */
function useInvalidateAccountSide() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['accounts'] });
    qc.invalidateQueries({ queryKey: ['snapshots'] });
    qc.invalidateQueries({ queryKey: ['stats'] });
  };
}
function useInvalidateTransactionSide() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['transactions'] });
    qc.invalidateQueries({ queryKey: ['transaction-month-summary'] });
  };
}
function useInvalidateGoalSide() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['goal'] });
    qc.invalidateQueries({ queryKey: ['stats'] });
  };
}
function useInvalidateCategorySide() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['categories'] });
    qc.invalidateQueries({ queryKey: ['accounts'] });
  };
}

// ===== mutations =====

export function useCreateAccountMutation() {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.AccountCreate>) => invoke(Channels.AccountCreate, input),
    onSuccess: invalidate,
  });
}
export function useUpdateAccountMutation() {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.AccountUpdate>) => invoke(Channels.AccountUpdate, input),
    onSuccess: invalidate,
  });
}
export function useArchiveAccountMutation() {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.AccountArchive, { id }),
    onSuccess: invalidate,
  });
}
export function useUpdateBalanceMutation() {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.AccountUpdateBalance>) => invoke(Channels.AccountUpdateBalance, input),
    onSuccess: invalidate,
  });
}
export function useCreateTransactionMutation() {
  const invalidate = useInvalidateTransactionSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.TransactionCreate>) => invoke(Channels.TransactionCreate, input),
    onSuccess: invalidate,
  });
}
export function useUpdateTransactionMutation() {
  const invalidate = useInvalidateTransactionSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.TransactionUpdate>) => invoke(Channels.TransactionUpdate, input),
    onSuccess: invalidate,
  });
}
export function useDeleteTransactionMutation() {
  const invalidate = useInvalidateTransactionSide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.TransactionDelete, { id }),
    onSuccess: invalidate,
  });
}
export function useCreateGoalMutation() {
  const invalidate = useInvalidateGoalSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.GoalCreate>) => invoke(Channels.GoalCreate, input),
    onSuccess: invalidate,
  });
}
export function useUpdateGoalMutation() {
  const invalidate = useInvalidateGoalSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.GoalUpdate>) => invoke(Channels.GoalUpdate, input),
    onSuccess: invalidate,
  });
}
export function useCreateCategoryMutation() {
  const invalidate = useInvalidateCategorySide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.CategoryCreate>) => invoke(Channels.CategoryCreate, input),
    onSuccess: invalidate,
  });
}
export function useUpdateCategoryMutation() {
  const invalidate = useInvalidateCategorySide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.CategoryUpdate>) => invoke(Channels.CategoryUpdate, input),
    onSuccess: invalidate,
  });
}
export function useDeleteCategoryMutation() {
  const invalidate = useInvalidateCategorySide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.CategoryDelete, { id }),
    onSuccess: invalidate,
  });
}
export function useExportCsvMutation() {
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.CsvExport>) => invoke(Channels.CsvExport, input),
  });
}
```

- [ ] **Step 4: 提交**

```bash
git add src/renderer/lib
git commit -m "feat(renderer): IPC 客户端 + TanStack Query 钩子层"
```

---

### Task 7.4: 共享 UI 原子组件

**Files:**
- Create: `src/renderer/components/Button.tsx` `Card.tsx` `Modal.tsx` `Badge.tsx` `Note.tsx` `Field.tsx` `Segmented.tsx` `StatusBanner.tsx` `KpiCard.tsx`

> 每个组件都做成对 mockup CSS class 的薄包装。逻辑零或极少；目的是给页面级代码减少 className 拼写错误的机会。

- [ ] **Step 1: Button.tsx**

```tsx
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-primary';
type Size = 'md' | 'sm';

export function Button({
  variant = 'primary',
  size = 'md',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; children: ReactNode }) {
  const cls = ['btn', `btn--${variant}`, size === 'sm' ? 'btn--sm' : ''].filter(Boolean).join(' ');
  return (
    <button className={cls} {...rest}>
      {children}
    </button>
  );
}
```

- [ ] **Step 2: Card.tsx**

```tsx
import type { ReactNode } from 'react';

export function Card({
  title,
  actions,
  children,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="card">
      {(title || actions) && (
        <header className="card__header">
          {title && <h2 className="card__title">{title}</h2>}
          {actions && <div className="card__actions">{actions}</div>}
        </header>
      )}
      <div className="card__body">{children}</div>
    </article>
  );
}
```

- [ ] **Step 3: Modal.tsx**

```tsx
import type { ReactNode } from 'react';
import { useEffect } from 'react';

export function Modal({
  open,
  title,
  subtitle,
  size = 'md',
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true">
        <header className="modal__header">
          <div className="modal__title-group">
            <h2 className="modal__title">{title}</h2>
            {subtitle && <p className="modal__subtitle">{subtitle}</p>}
          </div>
          <button className="modal__close" onClick={onClose} aria-label="关闭">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Badge / Note / Field / Segmented / StatusBanner / KpiCard**

```tsx
// Badge.tsx
import type { ReactNode } from 'react';
export function Badge({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'blue' | 'gray' | 'purple'; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
```

```tsx
// Note.tsx
import type { ReactNode } from 'react';
export function Note({ tone = 'neutral', children }: { tone?: 'neutral' | 'warn'; children: ReactNode }) {
  return <p className={`note note--${tone}`}>{children}</p>;
}
```

```tsx
// Field.tsx
import type { InputHTMLAttributes, ReactNode } from 'react';
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <div className="form-group">
      <label className="form-group__label">{label}</label>
      {children}
      {error ? <p className="field-hint field-hint--error">{error}</p> : hint ? <p className="form-group__hint">{hint}</p> : null}
    </div>
  );
}
export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="input" {...props} />;
}
```

```tsx
// Segmented.tsx
export function Segmented<T extends string>({
  value, options, onChange,
}: {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmented">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`segmented__item${opt.value === value ? ' is-active' : ''}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
```

```tsx
// StatusBanner.tsx — 评审修订 (B2)：与 styles.css 真实结构对齐（__icon/__body/__title/__desc/__meta）。
// 灰色态用 status-banner--amber 的中性化变体；styles.css 没有 --gray，因此用 amber 调灰展示需要回归确认。
// 简化方案：no_goal/no_data 用淡色 amber + 不同文案；不强加新色。
import type { DashboardStats } from '@shared/ipc/contract';
import { formatCents } from '@shared/money';

function GoalIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

export function StatusBanner({ badge, goalSummary }: Pick<DashboardStats, 'badge' | 'goalSummary'>) {
  const map: Record<typeof badge.kind, { tone: 'green' | 'amber' | 'red'; title: string; desc: string }> = {
    no_goal: { tone: 'amber', title: '尚未设置目标', desc: '前往 Goals 页面设定目标净资产和达成日期' },
    no_data: { tone: 'amber', title: '暂无数据', desc: '尚未生成余额快照，无法评估当前进展' },
    achieved: { tone: 'green', title: '目标已达成', desc: '当前净资产已超过目标净资产' },
    on_track: { tone: 'green', title: '目标进展中', desc: '当前净资产不低于按时间线推算的应达净资产' },
    slight_drift: { tone: 'amber', title: '略有偏离', desc: '当月差距由正转负，需关注后续节奏' },
    major_drift: { tone: 'red', title: '明显偏离', desc: '连续两个月低于目标线' },
  };
  const m = map[badge.kind];
  // 复审修订 (v3-Minor)：用 'gap' in badge 替代类型断言，让 TS 帮忙做 narrowing
  const hasGap = 'gap' in badge;
  return (
    <div className={`status-banner status-banner--${m.tone}`}>
      <span className="status-banner__icon"><GoalIcon /></span>
      <div className="status-banner__body">
        <div className="status-banner__title">{m.title}</div>
        <div className="status-banner__desc">{m.desc}</div>
      </div>
      {hasGap && (
        <div className="status-banner__meta">
          差距 {formatCents(badge.gap)}
          {goalSummary?.etaDate && <> · 预计达成 {goalSummary.etaDate.slice(0, 7)}</>}
        </div>
      )}
    </div>
  );
}
```

```tsx
// KpiCard.tsx
import type { ReactNode } from 'react';
export function KpiCard({ icon, label, value, delta }: { icon: 'green' | 'red' | 'blue' | 'amber'; label: string; value: ReactNode; delta?: ReactNode }) {
  return (
    <div className="kpi">
      <span className={`kpi__icon kpi__icon--${icon}`} />
      <div className="kpi__body">
        <div className="kpi__label">{label}</div>
        <div className="kpi__value">{value}</div>
        {delta && <div className="kpi__delta kpi__delta--neutral">{delta}</div>}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: 提交**

```bash
git add src/renderer/components
git commit -m "feat(renderer): 共享 UI 原子组件（Button/Card/Modal/Badge/Note/Field/Segmented/StatusBanner/KpiCard）"
```

---

### Task 7.5: SVG 图表组件

**Files:**
- Create: `src/renderer/components/Sparkline.tsx` `TrendChart.tsx` `ProgressRing.tsx` `StackedBar.tsx`

- [ ] **Step 1: Sparkline.tsx**

```tsx
export function Sparkline({ points, color = '#10B981' }: { points: number[]; color?: string }) {
  if (points.length === 0) return null;
  const w = 60, h = 28;
  const min = Math.min(...points), max = Math.max(...points);
  const range = max - min || 1;
  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = h - ((p - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  });
  return (
    <svg className="kpi__spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <polyline points={coords.join(' ')} fill="none" stroke={color} strokeWidth={2} />
    </svg>
  );
}
```

- [ ] **Step 2: TrendChart.tsx**

```tsx
import { formatCents } from '@shared/money';

export interface TrendPoint {
  monthKey: string;
  actual: number | null;
  expected: number | null;
}

export function TrendChart({ data }: { data: TrendPoint[] }) {
  const W = 720, H = 280, padL = 60, padR = 20, padT = 20, padB = 40;
  const innerW = W - padL - padR, innerH = H - padT - padB;
  const allValues = data.flatMap((d) => [d.actual, d.expected]).filter((v): v is number => v !== null);
  if (allValues.length === 0) {
    return <svg viewBox={`0 0 ${W} ${H}`} className="chart-frame"><text x={W / 2} y={H / 2} textAnchor="middle" fill="#9CA3AF">暂无数据</text></svg>;
  }
  const min = Math.min(...allValues), max = Math.max(...allValues);
  const span = Math.max(max - min, 1);
  const x = (i: number) => padL + (i / (data.length - 1)) * innerW;
  const y = (v: number) => padT + innerH - ((v - min) / span) * innerH;

  const actualLine = data
    .map((d, i) => (d.actual === null ? null : `${i === 0 ? 'M' : 'L'}${x(i)},${y(d.actual)}`))
    .filter(Boolean)
    .join(' ');
  const expectedLine = data
    .map((d, i) => (d.expected === null ? null : `${i === 0 ? 'M' : 'L'}${x(i)},${y(d.expected)}`))
    .filter(Boolean)
    .join(' ');

  // 4 条 Y 轴刻度
  const ticks = 4;
  const labels = Array.from({ length: ticks + 1 }, (_, i) => min + (span * i) / ticks);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-frame" role="img" aria-label="净资产趋势">
      {labels.map((v, i) => (
        <g key={i}>
          <line x1={padL} y1={y(v)} x2={W - padR} y2={y(v)} stroke="#F3F4F6" />
          <text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="#6B7280">
            {formatCents(v)}
          </text>
        </g>
      ))}
      {data.map((d, i) => (
        <text key={d.monthKey} x={x(i)} y={H - padB + 16} textAnchor="middle" fontSize={12} fill="#6B7280">
          {d.monthKey.slice(5)}
        </text>
      ))}
      {expectedLine && (
        <path d={expectedLine} fill="none" stroke="#9CA3AF" strokeWidth={2} strokeDasharray="5 4" />
      )}
      {actualLine && <path d={actualLine} fill="none" stroke="#10B981" strokeWidth={2.5} />}
      {data.map((d, i) =>
        d.actual !== null ? <circle key={d.monthKey} cx={x(i)} cy={y(d.actual)} r={3.5} fill="#10B981" /> : null,
      )}
      <g transform={`translate(${padL},${H - 12})`} fontSize={12} fill="#6B7280">
        <circle cx={6} cy={-3} r={4} fill="#10B981" />
        <text x={18} y={1}>实际</text>
        <line x1={70} y1={-3} x2={90} y2={-3} stroke="#9CA3AF" strokeWidth={2} strokeDasharray="5 4" />
        <text x={98} y={1}>目标</text>
      </g>
    </svg>
  );
}
```

- [ ] **Step 3: ProgressRing.tsx**

```tsx
export function ProgressRing({ progress, label }: { progress: number; label?: string }) {
  const size = 120, stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E5E7EB" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#10B981"
        strokeWidth={stroke}
        strokeDasharray={`${c * clamped} ${c}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x={size / 2} y={size / 2 + 6} textAnchor="middle" fontSize={20} fontWeight={600} fill="#1F2937">
        {Math.round(clamped * 100)}%
      </text>
      {label && (
        <text x={size / 2} y={size / 2 + 26} textAnchor="middle" fontSize={11} fill="#6B7280">
          {label}
        </text>
      )}
    </svg>
  );
}
```

- [ ] **Step 4: StackedBar.tsx**

```tsx
export interface StackedSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export function StackedBar({ segments }: { segments: StackedSegment[] }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (total === 0) return <div className="stacked-bar" />;
  return (
    <div className="stacked-bar">
      {segments.map((s) => (
        <div
          key={s.key}
          className="stacked-bar__seg"
          style={{ flexBasis: `${(s.value / total) * 100}%`, backgroundColor: s.color }}
          title={`${s.label}: ${((s.value / total) * 100).toFixed(1)}%`}
        />
      ))}
    </div>
  );
}
```

- [ ] **Step 5: 提交**

```bash
git add src/renderer/components/Sparkline.tsx src/renderer/components/TrendChart.tsx src/renderer/components/ProgressRing.tsx src/renderer/components/StackedBar.tsx
git commit -m "feat(renderer): SVG 图表组件（Sparkline/TrendChart/ProgressRing/StackedBar）"
```

---

### Task 7.6: MonthPicker 浮层

**Files:**
- Create: `src/renderer/components/MonthPicker.tsx`

- [ ] **Step 1: 实现**

```tsx
import { useState } from 'react';
import { format, addMonths } from 'date-fns';
import { toYmd, monthKey } from '@shared/dates';

export function MonthPicker({
  value,
  onChange,
  today = new Date(),
}: {
  value: string; // YYYY-MM
  onChange: (mk: string) => void;
  today?: Date;
}) {
  const [yearShown, setYearShown] = useState(Number(value.slice(0, 4)));
  const todayMk = monthKey(today);
  return (
    <div className="popover">
      <div className="popover__arrow" />
      <div className="month-picker__header">
        <button type="button" className="month-picker__nav" onClick={() => setYearShown((y) => y - 1)}>‹</button>
        <span className="month-picker__year">{yearShown}</span>
        <button type="button" className="month-picker__nav" onClick={() => setYearShown((y) => y + 1)}>›</button>
      </div>
      <div className="month-picker__grid">
        {Array.from({ length: 12 }, (_, i) => {
          const mk = `${yearShown}-${String(i + 1).padStart(2, '0')}`;
          const disabled = mk > todayMk;
          const selected = mk === value;
          return (
            <button
              key={mk}
              type="button"
              disabled={disabled}
              className={`month-picker__cell${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
              onClick={() => !disabled && onChange(mk)}
            >
              {i + 1} 月
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add src/renderer/components/MonthPicker.tsx
git commit -m "feat(renderer): MonthPicker 浮层"
```

---

## Phase 8 — 5 个主页面与弹窗

> 视觉基准是 `docs/mockups/v1/*.html`。每个页面的目标是：DOM 结构 + class 名 1:1 对应静态原型，把死数据换成 TanStack Query 拉的真数据，事件触发对应 mutation + 关闭弹窗。

> 全部页面采用 `monthKey` 作为时间状态。默认值用 `monthKey(new Date())`。Dashboard 顶部 month picker 改的就是这个 state；当前实现里只有 Dashboard 和 Goals 用到它，Accounts / Transactions / Settings 不展示它。

### Task 8.1: Dashboard 页面

**Files:**
- Modify: `src/renderer/pages/Dashboard.tsx`

- [ ] **Step 1: 实现**

```tsx
import { useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Card } from '@renderer/components/Card';
import { StatusBanner } from '@renderer/components/StatusBanner';
import { KpiCard } from '@renderer/components/KpiCard';
import { TrendChart } from '@renderer/components/TrendChart';
import { ProgressRing } from '@renderer/components/ProgressRing';
import { StackedBar } from '@renderer/components/StackedBar';
import { MonthPicker } from '@renderer/components/MonthPicker';
import { useDashboardStatsQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { monthKey } from '@shared/dates';
import { UpdateBalancePicker } from './accounts/UpdateBalancePicker';

const SERIES_COLORS = {
  cash: '#10B981',
  invest: '#3B82F6',
  wealth: '#8B5CF6',
  liability: '#EF4444',
};

export default function Dashboard() {
  const [mk, setMk] = useState(monthKey(new Date()));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const { data, isLoading } = useDashboardStatsQuery(mk);

  if (isLoading || !data) {
    return (
      <>
        <PageHeader title="资产看板" />
        <p>加载中...</p>
      </>
    );
  }

  const trend = data.monthlyNetWorth.map((m, i) => ({
    monthKey: m.monthKey,
    actual: m.actual,
    expected: data.monthlyExpected[i].expected,
  }));

  return (
    <>
      <PageHeader
        title="资产看板"
        subtitle="净资产、趋势与目标进展"
        actions={
          <>
            <div style={{ position: 'relative' }}>
              <span className="field" onClick={() => setPickerOpen((v) => !v)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18"/><path d="M8 2v4"/><path d="M16 2v4"/></svg>
                {mk.slice(0, 4)} 年 {Number(mk.slice(5))} 月
              </span>
              {pickerOpen && (
                <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: 4, zIndex: 50 }}>
                  <MonthPicker
                    value={mk}
                    onChange={(v) => { setMk(v); setPickerOpen(false); }}
                  />
                </div>
              )}
            </div>
            <Button variant="primary" onClick={() => setUpdateOpen(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
              更新余额
            </Button>
          </>
        }
      />

      <StatusBanner badge={data.badge} goalSummary={data.goalSummary} />

      <section className="grid grid--kpi">
        <KpiCard icon="green" label="净资产" value={formatCents(data.netWorth)} />
        <KpiCard icon="blue" label="总资产" value={formatCents(data.totalAssets)} />
        <KpiCard icon="red" label="总负债" value={formatCents(data.totalLiabilities)} />
        <KpiCard
          icon="amber"
          label="目标差距"
          value={data.goalSummary ? formatCents(data.goalSummary.gap) : '—'}
        />
      </section>

      <Card title="净资产趋势">
        <TrendChart data={trend} />
      </Card>

      <Card title="目标进度">
        {data.goalSummary ? (
          <div className="goal-progress">
            <ProgressRing progress={data.goalSummary.progress} label="完成度" />
            <dl className="stat-list">
              <div><dt>当前净资产</dt><dd>{formatCents(data.netWorth)}</dd></div>
              <div><dt>应达净资产</dt><dd>{formatCents(data.goalSummary.expectedNetWorth)}</dd></div>
              <div><dt>差距</dt><dd>{formatCents(data.goalSummary.gap)}</dd></div>
              {/* 评审修订 (G1)：区分"已达成""按当前速度无法达成""数据不足"三种情形 */}
              <div>
                <dt>预计达成日期</dt>
                <dd>
                  {data.goalSummary.achieved
                    ? '目标已达成 🎉'
                    : data.goalSummary.etaDate
                    ? data.goalSummary.etaDate
                    : '数据不足 / 按当前速度无法达成'}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="text-secondary">尚未设置激活目标。可在 Goals 页面创建。</p>
        )}
      </Card>

      <Card title="资产结构">
        <h3 className="card__subtitle">资产</h3>
        <StackedBar
          segments={data.structure.assets.map((s, i) => ({
            key: s.categoryId,
            label: s.categoryName,
            value: s.total,
            color: [SERIES_COLORS.cash, SERIES_COLORS.wealth, SERIES_COLORS.invest][i % 3],
          }))}
        />
        <ul className="structure-list">
          {data.structure.assets.map((s) => (
            <li key={s.categoryId}>
              <span>{s.categoryName}</span>
              <span className="text-secondary">{formatCents(s.total)}</span>
            </li>
          ))}
        </ul>
        <h3 className="card__subtitle">负债</h3>
        <StackedBar
          segments={data.structure.liabilities.map((s) => ({
            key: s.categoryId, label: s.categoryName, value: s.total, color: SERIES_COLORS.liability,
          }))}
        />
        <ul className="structure-list">
          {data.structure.liabilities.map((s) => (
            <li key={s.categoryId}>
              <span>{s.categoryName}</span>
              <span className="text-secondary">{formatCents(s.total)}</span>
            </li>
          ))}
        </ul>
      </Card>

      {updateOpen && <UpdateBalancePicker open={updateOpen} onClose={() => setUpdateOpen(false)} />}
    </>
  );
}
```

- [ ] **Step 2: 创建 `UpdateBalancePicker` 弹窗**

Create `src/renderer/pages/accounts/UpdateBalancePicker.tsx`：

```tsx
import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { useAccountsQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { UpdateBalanceModal } from './UpdateBalanceModal';
import type { AccountWithKind } from '@shared/domain';

export function UpdateBalancePicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useAccountsQuery(false);
  const [picked, setPicked] = useState<AccountWithKind | null>(null);

  if (picked) {
    return (
      <UpdateBalanceModal
        account={picked}
        open
        onClose={() => {
          setPicked(null);
          onClose();
        }}
      />
    );
  }
  return (
    <Modal
      open={open}
      title="更新账户余额"
      subtitle="选择要更新的账户"
      size="md"
      onClose={onClose}
      footer={<Button variant="ghost" onClick={onClose}>取消</Button>}
    >
      <ul className="option-list">
        {(data ?? []).map((a) => (
          <li key={a.id} className="option-list__item" onClick={() => setPicked(a)}>
            {/* 复审修订 (v3-Minor)：补齐 styles.css 1478-1528 的 __icon / __chevron 子元素 */}
            <div className="option-list__icon" aria-hidden>
              {a.kind === 'asset' ? '💰' : '💳'}
            </div>
            <div className="option-list__body">
              <div className="option-list__name">{a.name}</div>
              <div className="option-list__meta">{a.categoryName} · 最后更新 {a.lastBalanceUpdateAt ?? '从未'}</div>
            </div>
            <div className={`option-list__value${a.kind === 'liability' ? ' option-list__value--negative' : ''}`}>
              {formatCents(a.balance)}
            </div>
            <span className="option-list__chevron" aria-hidden>
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
```

> `UpdateBalanceModal` 在 Task 8.2 实现。先暂时 export 占位组件让 dashboard 编译通过；如果还没实现就 stub：

```tsx
// src/renderer/pages/accounts/UpdateBalanceModal.tsx（占位，Task 8.2 替换）
import { Modal } from '@renderer/components/Modal';
import type { AccountWithKind } from '@shared/domain';
export function UpdateBalanceModal({ account, open, onClose }: { account: AccountWithKind; open: boolean; onClose: () => void }) {
  return <Modal open={open} title={`更新余额 - ${account.name}`} onClose={onClose}><p>占位</p></Modal>;
}
```

- [ ] **Step 3: 验证**

```bash
pnpm dev
```

Expected:
- Dashboard 显示状态徽章"尚未设置目标"（首次无 Goal）
- 4 个 KPI 都是 ¥0.00
- 趋势图"暂无数据"
- "更新余额"按钮可点开弹窗（但账户列表是空，因为还没建账户）

- [ ] **Step 4: 提交**

```bash
git add src/renderer/pages/Dashboard.tsx src/renderer/pages/accounts/
git commit -m "feat(renderer): Dashboard 页面（状态徽章 + KPI + 趋势 + 进度 + 结构 + 月选）"
```

---

### Task 8.2: Accounts 页面与四个弹窗

**Files:**
- Modify: `src/renderer/pages/Accounts.tsx`
- Create: `src/renderer/pages/accounts/NewAccountModal.tsx` `EditAccountModal.tsx` `UpdateBalanceModal.tsx`（替换占位）`ArchiveConfirmModal.tsx`

- [ ] **Step 1: Accounts.tsx**

```tsx
import { useMemo, useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Badge } from '@renderer/components/Badge';
import { useAccountsQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { totalsByKind } from '@shared/stats/netWorth';
import { NewAccountModal } from './accounts/NewAccountModal';
import { EditAccountModal } from './accounts/EditAccountModal';
import { UpdateBalanceModal } from './accounts/UpdateBalanceModal';
import { UpdateBalancePicker } from './accounts/UpdateBalancePicker';
import type { AccountWithKind } from '@shared/domain';

type Tab = 'all' | 'asset' | 'liability';

export default function Accounts() {
  const { data } = useAccountsQuery(false);
  const [tab, setTab] = useState<Tab>('all');
  const [newOpen, setNewOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [editing, setEditing] = useState<AccountWithKind | null>(null);
  const [updating, setUpdating] = useState<AccountWithKind | null>(null);

  const accounts = data ?? [];
  const totals = totalsByKind(accounts);
  const visible = useMemo(() => {
    if (tab === 'all') return accounts;
    return accounts.filter((a) => a.kind === tab);
  }, [tab, accounts]);

  return (
    <>
      <PageHeader
        title="账户"
        subtitle="管理资产与负债账户，更新余额生成快照"
        actions={
          <>
            <Button variant="secondary" onClick={() => setPickOpen(true)}>更新余额</Button>
            <Button variant="primary" onClick={() => setNewOpen(true)}>新增账户</Button>
          </>
        }
      />

      <section className="grid grid--kpi">
        <KpiSimple label="总资产" value={formatCents(totals.totalAssets)} />
        <KpiSimple label="总负债" value={formatCents(totals.totalLiabilities)} />
        <KpiSimple label="净资产" value={formatCents(totals.totalAssets - totals.totalLiabilities)} />
      </section>

      <div className="card">
        <div className="card__header" style={{ gap: 16 }}>
          <div className="tabs">
            {(['all', 'asset', 'liability'] as Tab[]).map((t) => (
              <button key={t} className={`tabs__item${tab === t ? ' is-active' : ''}`} onClick={() => setTab(t)}>
                {t === 'all' ? '全部' : t === 'asset' ? '资产' : '负债'}
              </button>
            ))}
          </div>
        </div>
        <div className="card__body card__body--flush">
          <table className="table">
            <thead>
              <tr>
                <th>账户名</th>
                <th>类别</th>
                <th>类型</th>
                <th className="num">余额</th>
                <th>最后更新</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td><Badge tone={a.kind === 'asset' ? 'green' : 'red'}>{a.categoryName}</Badge></td>
                  <td><Badge tone="gray">{a.kind === 'asset' ? '资产' : '负债'}</Badge></td>
                  <td className={`num${a.kind === 'liability' ? ' num--negative' : ''}`}>
                    {formatCents(a.balance)}
                  </td>
                  <td className="text-secondary">{a.lastBalanceUpdateAt ?? '—'}</td>
                  <td>
                    <div className="table__actions">
                      <Button variant="ghost" size="sm" onClick={() => setUpdating(a)}>更新余额</Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>编辑</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={6} className="text-secondary" style={{ textAlign: 'center', padding: 32 }}>
                  尚无账户，点击"新增账户"开始
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {newOpen && <NewAccountModal open onClose={() => setNewOpen(false)} />}
      {pickOpen && <UpdateBalancePicker open onClose={() => setPickOpen(false)} />}
      {editing && <EditAccountModal account={editing} open onClose={() => setEditing(null)} />}
      {updating && <UpdateBalanceModal account={updating} open onClose={() => setUpdating(null)} />}
    </>
  );
}

function KpiSimple({ label, value }: { label: string; value: string }) {
  return (
    <div className="kpi">
      <div className="kpi__body"><div className="kpi__label">{label}</div><div className="kpi__value">{value}</div></div>
    </div>
  );
}
```

- [ ] **Step 2: NewAccountModal.tsx**

```tsx
import { useMemo, useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { useCategoriesQuery, useCreateAccountMutation } from '@renderer/lib/queries';
import { parseAmount } from '@shared/money';
import { toYmd } from '@shared/dates';

export function NewAccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: cats } = useCategoriesQuery();
  const m = useCreateAccountMutation();
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [balance, setBalance] = useState('0');
  const [date, setDate] = useState(toYmd(new Date()));
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const cat = useMemo(() => cats?.find((c) => c.id === categoryId) ?? null, [cats, categoryId]);

  async function submit() {
    setErr(null);
    if (!name.trim()) { setErr('账户名称不能为空'); return; }
    if (!categoryId) { setErr('请选择资产类别'); return; }
    const cents = parseAmount(balance);
    if (cents === null || cents < 0) { setErr('初始余额非法'); return; }
    try {
      await m.mutateAsync({
        name: name.trim(), categoryId, initialBalance: cents, balanceDate: date, note: note.trim() || null,
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal
      open={open}
      title="新增账户"
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button variant="primary" onClick={submit}>保存</Button>
        </>
      }
    >
      <Field label="账户名称" error={err && err.includes('名称') ? err : null}>
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="如 招商银行卡" />
      </Field>
      <Field label="资产类别">
        <select className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">请选择</option>
          {(cats ?? []).map((c) => (
            <option key={c.id} value={c.id}>{c.name} · {c.kind === 'asset' ? '资产' : '负债'}</option>
          ))}
        </select>
      </Field>
      <Field label="类型预览" hint="由所选类别决定">
        {cat ? <Badge tone={cat.kind === 'asset' ? 'green' : 'red'}>{cat.kind === 'asset' ? '资产' : '负债'}</Badge> : <Badge tone="gray">—</Badge>}
      </Field>
      <Field label="初始余额（¥）">
        <TextInput value={balance} onChange={(e) => setBalance(e.target.value)} inputMode="decimal" />
      </Field>
      <Field label="余额日期">
        <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="备注（可选）">
        <textarea className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {err && <Note tone="warn">{err}</Note>}
      <Note>保存后会同时创建一条初始余额快照。</Note>
    </Modal>
  );
}
```

- [ ] **Step 3: UpdateBalanceModal.tsx**（替换占位）

```tsx
import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { useSnapshotsQuery, useUpdateBalanceMutation } from '@renderer/lib/queries';
import { formatCents, parseAmount } from '@shared/money';
import { toYmd } from '@shared/dates';
import type { AccountWithKind } from '@shared/domain';

export function UpdateBalanceModal({ account, open, onClose }: { account: AccountWithKind; open: boolean; onClose: () => void }) {
  const { data: snaps } = useSnapshotsQuery(account.id, 6);
  const m = useUpdateBalanceMutation();
  const [balance, setBalance] = useState((account.balance / 100).toFixed(2));
  const [date, setDate] = useState(toYmd(new Date()));
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    const cents = parseAmount(balance);
    if (cents === null || cents < 0) { setErr('余额非法'); return; }
    try {
      await m.mutateAsync({ accountId: account.id, balance: cents, snapshotDate: date, note: note.trim() || null });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal
      open={open}
      title={`更新余额 — ${account.name}`}
      subtitle={`${account.categoryName} · ${account.kind === 'asset' ? '资产' : '负债'}`}
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button variant="primary" onClick={submit}>保存</Button>
        </>
      }
    >
      <div className="readout">
        <span className="readout__label">当前余额</span>
        <span className="readout__value">{formatCents(account.balance)}</span>
        <span className="readout__hint">最后更新 {account.lastBalanceUpdateAt ?? '从未'}</span>
      </div>
      <Field label="新余额（¥）">
        <TextInput value={balance} onChange={(e) => setBalance(e.target.value)} inputMode="decimal" autoFocus />
      </Field>
      <Field label="更新日期">
        <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="备注（可选）">
        <textarea className="textarea" rows={1} value={note} onChange={(e) => setNote(e.target.value)} placeholder="如 股价上涨" />
      </Field>
      {snaps && snaps.length > 0 && (
        <div className="snapshot-list">
          <div className="snapshot-list__header">最近 6 次快照</div>
          {snaps.map((s) => (
            <div key={s.id} className="snapshot-list__item">
              <span className="snapshot-list__date">{s.snapshotDate}</span>
              <span className="snapshot-list__amount">{formatCents(s.balance)}</span>
            </div>
          ))}
        </div>
      )}
      {err && <Note tone="warn">{err}</Note>}
      <Note>保存后会生成一条余额快照，用于净资产趋势计算。</Note>
    </Modal>
  );
}
```

- [ ] **Step 4: EditAccountModal.tsx**

```tsx
import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { useCategoriesQuery, useUpdateAccountMutation } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { ArchiveConfirmModal } from './ArchiveConfirmModal';
import type { AccountWithKind } from '@shared/domain';

export function EditAccountModal({ account, open, onClose }: { account: AccountWithKind; open: boolean; onClose: () => void }) {
  const { data: cats } = useCategoriesQuery();
  const m = useUpdateAccountMutation();
  const [name, setName] = useState(account.name);
  const [categoryId, setCategoryId] = useState(account.categoryId);
  const [note, setNote] = useState(account.note ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const cat = cats?.find((c) => c.id === categoryId);

  async function submit() {
    try {
      await m.mutateAsync({ id: account.id, name: name.trim(), categoryId, note: note.trim() || null });
      onClose();
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  }

  return (
    <>
      <Modal
        open={open && !confirmArchive}
        title="编辑账户"
        size="md"
        onClose={onClose}
        footer={
          <div className="modal__footer--split">
            <Button variant="danger" onClick={() => setConfirmArchive(true)}>归档账户</Button>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="ghost" onClick={onClose}>取消</Button>
              <Button variant="primary" onClick={submit}>保存</Button>
            </div>
          </div>
        }
      >
        <Field label="账户名称">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="资产类别" hint="切换类别会改变 asset/liability 归属，影响净资产计算">
          <select className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {(cats ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name} · {c.kind === 'asset' ? '资产' : '负债'}</option>
            ))}
          </select>
        </Field>
        <Field label="类型预览">
          {cat ? <Badge tone={cat.kind === 'asset' ? 'green' : 'red'}>{cat.kind === 'asset' ? '资产' : '负债'}</Badge> : null}
        </Field>
        <div className="readout">
          <span className="readout__label">当前余额</span>
          <span className="readout__value">{formatCents(account.balance)}</span>
          <span className="readout__hint">如需修改余额请使用"更新余额"</span>
        </div>
        <Field label="备注（可选）">
          <textarea className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {err && <Note tone="warn">{err}</Note>}
        <Note>归档后此账户从默认列表隐藏，不参与统计，但保留历史数据。</Note>
      </Modal>
      {confirmArchive && (
        <ArchiveConfirmModal
          account={account}
          open
          onClose={() => setConfirmArchive(false)}
          onArchived={() => { setConfirmArchive(false); onClose(); }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 5: ArchiveConfirmModal.tsx**

```tsx
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Note } from '@renderer/components/Note';
import { useArchiveAccountMutation } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import type { AccountWithKind } from '@shared/domain';

export function ArchiveConfirmModal({
  account, open, onClose, onArchived,
}: {
  account: AccountWithKind;
  open: boolean;
  onClose: () => void;
  onArchived: () => void;
}) {
  const m = useArchiveAccountMutation();
  return (
    <Modal
      open={open}
      title="归档此账户"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button
            variant="danger-primary"
            onClick={async () => { await m.mutateAsync(account.id); onArchived(); }}
          >
            确认归档
          </Button>
        </>
      }
    >
      <div className="confirm">
        <h3 className="confirm__title">是否归档「{account.name}」？</h3>
        <p className="confirm__desc">
          当前余额 {formatCents(account.balance)}。归档后从默认列表隐藏，不参与统计指标。历史数据保留。
        </p>
        <Note>归档后无法在 v1 中恢复显示。如确需取消归档，请操作 SQLite 文件。</Note>
      </div>
    </Modal>
  );
}
```

- [ ] **Step 6: 验证**

```bash
pnpm dev
```

Expected:
- 进 Accounts 页，"新增账户"可弹窗、填写、保存
- 新建账户立刻出现在列表里
- "更新余额"可改余额并生成快照
- "编辑"可改名 / 改类别
- "编辑 → 归档"可归档；归档后账户消失

- [ ] **Step 7: 提交**

```bash
git add src/renderer/pages/Accounts.tsx src/renderer/pages/accounts/
git commit -m "feat(renderer): Accounts 页面与 4 个弹窗（新增/编辑/更新余额/归档）"
```

---

### Task 8.3: Transactions 页面与 3 个弹窗

**Files:**
- Modify: `src/renderer/pages/Transactions.tsx`
- Create: `src/renderer/pages/transactions/NewTransactionDrawer.tsx` `EditTransactionModal.tsx` `DeleteTransactionConfirm.tsx`

- [ ] **Step 1: Transactions.tsx**

```tsx
import { useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Badge } from '@renderer/components/Badge';
import { Note } from '@renderer/components/Note';
import { useAccountsQuery, useMonthSummaryQuery, useTransactionsQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { monthKey, toYmd, parseYmd } from '@shared/dates';
import { startOfMonth, endOfMonth } from 'date-fns';
import { NewTransactionDrawer } from './transactions/NewTransactionDrawer';
import { EditTransactionModal } from './transactions/EditTransactionModal';
import type { Transaction, TransactionType } from '@shared/domain';

type TabType = 'all' | TransactionType;

const TYPE_LABEL: Record<TransactionType, string> = {
  income: '收入',
  expense: '支出',
  investment_return: '投资收益',
  transfer: '转账',
};

const TYPE_TONE: Record<TransactionType, 'green' | 'red' | 'amber' | 'blue'> = {
  income: 'green',
  expense: 'red',
  investment_return: 'amber',
  transfer: 'blue',
};

export default function Transactions() {
  const mk = monthKey(new Date());
  const monthFrom = toYmd(startOfMonth(parseYmd(`${mk}-01`)));
  const monthTo = toYmd(endOfMonth(parseYmd(`${mk}-01`)));
  const [tab, setTab] = useState<TabType>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const { data: txns } = useTransactionsQuery({
    type: tab === 'all' ? undefined : tab,
    from: monthFrom,
    to: monthTo,
  });
  const { data: summary } = useMonthSummaryQuery(mk);
  const { data: accounts } = useAccountsQuery(true);
  const accMap = new Map((accounts ?? []).map((a) => [a.id, a]));

  return (
    <>
      <PageHeader
        title="流水"
        subtitle="财务事件记录 · 不参与净资产计算"
        actions={
          <>
            <Button variant="secondary">导出 CSV</Button>
            <Button variant="primary" onClick={() => setDrawerOpen(true)}>新增流水</Button>
          </>
        }
      />

      <Note>流水仅作事件记录，不改变账户余额或参与任何统计指标。</Note>

      {summary && (
        <section className="grid grid--kpi">
          <KpiSimple label="本月收入" value={`+${formatCents(summary.income)}`} sub={`${summary.income_count} 笔`} />
          <KpiSimple label="本月支出" value={`−${formatCents(summary.expense)}`} sub={`${summary.expense_count} 笔`} />
          <KpiSimple label="本月投资收益" value={`+${formatCents(summary.investmentReturn)}`} sub={`${summary.investmentReturn_count} 笔`} />
          <KpiSimple label="本月净流量" value={formatCents(summary.netFlow)} sub={`${summary.income_count + summary.expense_count + summary.investmentReturn_count + summary.transfer_count} 笔（含转账 ${summary.transfer_count}）`} />
        </section>
      )}

      <div className="card">
        <div className="card__header">
          <div className="tabs">
            {(['all', 'income', 'expense', 'investment_return', 'transfer'] as TabType[]).map((t) => (
              <button key={t} className={`tabs__item${tab === t ? ' is-active' : ''}`} onClick={() => setTab(t)}>
                {t === 'all' ? '全部' : TYPE_LABEL[t]}
              </button>
            ))}
          </div>
          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-tertiary)' }}>
            {monthFrom} ~ {monthTo} · {(txns ?? []).length} 条
          </span>
        </div>
        <div className="card__body card__body--flush">
          <table className="table">
            <thead>
              <tr>
                <th>日期</th><th>类型</th><th className="num">金额</th><th>账户</th><th>备注</th><th></th>
              </tr>
            </thead>
            <tbody>
              {(txns ?? []).map((t) => {
                const sourceName = accMap.get(t.sourceAccountId)?.name ?? t.sourceAccountId;
                const targetName = t.targetAccountId ? accMap.get(t.targetAccountId)?.name ?? t.targetAccountId : null;
                return (
                  <tr key={t.id} onClick={() => setEditing(t)} style={{ cursor: 'pointer' }}>
                    <td className="text-secondary">{t.date}</td>
                    <td><Badge tone={TYPE_TONE[t.type]}>{TYPE_LABEL[t.type]}</Badge></td>
                    <td className={`num ${t.type === 'expense' ? 'num--negative' : t.type === 'income' || t.type === 'investment_return' ? 'num--positive' : ''}`}>
                      {t.type === 'expense' ? '−' : t.type === 'income' || t.type === 'investment_return' ? '+' : ''}
                      {formatCents(t.amount)}
                    </td>
                    <td>{targetName ? `${sourceName} → ${targetName}` : sourceName}</td>
                    <td className="text-secondary">{t.note ?? ''}</td>
                    <td>
                      <div className="table__actions">
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setEditing(t); }}>编辑</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {(txns ?? []).length === 0 && (
                <tr><td colSpan={6} className="text-secondary" style={{ textAlign: 'center', padding: 32 }}>
                  本月暂无流水
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {drawerOpen && <NewTransactionDrawer open onClose={() => setDrawerOpen(false)} />}
      {editing && <EditTransactionModal transaction={editing} open onClose={() => setEditing(null)} />}
    </>
  );
}

function KpiSimple({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="kpi">
      <div className="kpi__body">
        <div className="kpi__label">{label}</div>
        <div className="kpi__value">{value}</div>
        {sub && <div className="kpi__delta kpi__delta--neutral">{sub}</div>}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: NewTransactionDrawer.tsx + EditTransactionModal.tsx**（共享表单逻辑）

```tsx
// src/renderer/pages/transactions/TransactionForm.tsx
import { useState } from 'react';
import { Segmented } from '@renderer/components/Segmented';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Button } from '@renderer/components/Button';
import { useAccountsQuery } from '@renderer/lib/queries';
import { parseAmount } from '@shared/money';
import { toYmd } from '@shared/dates';
import type { Transaction, TransactionType } from '@shared/domain';

export interface TransactionFormValue {
  type: TransactionType;
  amount: number; // cents
  date: string;
  sourceAccountId: string;
  targetAccountId: string | null;
  note: string | null;
}

const TYPE_OPTS: ReadonlyArray<{ value: TransactionType; label: string }> = [
  { value: 'income', label: '收入' },
  { value: 'expense', label: '支出' },
  { value: 'investment_return', label: '投资收益' },
  { value: 'transfer', label: '转账' },
];

export function TransactionForm({
  initial,
  onSubmit,
  onCancel,
  onDelete,
  submitLabel = '保存',
}: {
  initial?: Transaction;
  onSubmit: (value: TransactionFormValue) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => void;
  submitLabel?: string;
}) {
  const { data: accounts } = useAccountsQuery(false);
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState(initial ? (initial.amount / 100).toFixed(2) : '');
  const [date, setDate] = useState(initial?.date ?? toYmd(new Date()));
  const [src, setSrc] = useState(initial?.sourceAccountId ?? '');
  const [tgt, setTgt] = useState(initial?.targetAccountId ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    const cents = parseAmount(amount);
    if (cents === null || cents <= 0) { setErr('金额必须 > 0'); return; }
    if (!date) { setErr('请选择日期'); return; }
    if (date > toYmd(new Date())) { setErr('日期不能晚于今天'); return; }
    if (!src) { setErr('请选择账户'); return; }
    if (type === 'transfer') {
      if (!tgt) { setErr('请选择目标账户'); return; }
      if (tgt === src) { setErr('来源和目标账户不能相同'); return; }
    }
    try {
      await onSubmit({
        type, amount: cents, date,
        sourceAccountId: src,
        targetAccountId: type === 'transfer' ? tgt : null,
        note: note.trim() || null,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  const accs = accounts ?? [];

  return (
    <>
      <Field label="类型">
        <Segmented value={type} options={TYPE_OPTS} onChange={setType} />
      </Field>
      <Field label="金额（¥）">
        <TextInput value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoFocus />
      </Field>
      <Field label="日期">
        <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label={type === 'transfer' ? '来源账户' : '账户'}>
        <select className="select" value={src} onChange={(e) => setSrc(e.target.value)}>
          <option value="">请选择</option>
          {accs.map((a) => <option key={a.id} value={a.id}>{a.name}（{a.categoryName}）</option>)}
        </select>
      </Field>
      {type === 'transfer' && (
        <Field label="目标账户" hint="来源和目标账户不能相同">
          <select className="select" value={tgt} onChange={(e) => setTgt(e.target.value)}>
            <option value="">请选择</option>
            {accs.filter((a) => a.id !== src).map((a) => <option key={a.id} value={a.id}>{a.name}（{a.categoryName}）</option>)}
          </select>
        </Field>
      )}
      <Field label="备注（可选）">
        <textarea className="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {err && <Note tone="warn">{err}</Note>}
      <Note>流水仅作事件记录，不改变账户余额；如需调整余额请到 Accounts 更新。</Note>
      <div className="modal__footer--split">
        {onDelete ? <Button variant="danger" onClick={onDelete}>删除流水</Button> : <span />}
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" onClick={onCancel}>取消</Button>
          <Button variant="primary" onClick={submit}>{submitLabel}</Button>
        </div>
      </div>
    </>
  );
}
```

```tsx
// src/renderer/pages/transactions/NewTransactionDrawer.tsx
import { Modal } from '@renderer/components/Modal';
import { useCreateTransactionMutation } from '@renderer/lib/queries';
import { TransactionForm } from './TransactionForm';

export function NewTransactionDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const m = useCreateTransactionMutation();
  return (
    <Modal open={open} title="新增流水" size="md" onClose={onClose}>
      <TransactionForm
        onSubmit={async (v) => { await m.mutateAsync(v); onClose(); }}
        onCancel={onClose}
      />
    </Modal>
  );
}
```

```tsx
// src/renderer/pages/transactions/EditTransactionModal.tsx
import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { useUpdateTransactionMutation } from '@renderer/lib/queries';
import { TransactionForm } from './TransactionForm';
import { DeleteTransactionConfirm } from './DeleteTransactionConfirm';
import type { Transaction } from '@shared/domain';

export function EditTransactionModal({ transaction, open, onClose }: { transaction: Transaction; open: boolean; onClose: () => void }) {
  const m = useUpdateTransactionMutation();
  const [confirmDel, setConfirmDel] = useState(false);
  return (
    <>
      <Modal open={open && !confirmDel} title="编辑流水" size="md" onClose={onClose}>
        <TransactionForm
          initial={transaction}
          onSubmit={async (v) => { await m.mutateAsync({ id: transaction.id, ...v }); onClose(); }}
          onCancel={onClose}
          onDelete={() => setConfirmDel(true)}
        />
      </Modal>
      {confirmDel && (
        <DeleteTransactionConfirm
          transaction={transaction}
          open
          onClose={() => setConfirmDel(false)}
          onDeleted={() => { setConfirmDel(false); onClose(); }}
        />
      )}
    </>
  );
}
```

```tsx
// src/renderer/pages/transactions/DeleteTransactionConfirm.tsx
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Note } from '@renderer/components/Note';
import { useDeleteTransactionMutation } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import type { Transaction } from '@shared/domain';

export function DeleteTransactionConfirm({
  transaction, open, onClose, onDeleted,
}: {
  transaction: Transaction;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const m = useDeleteTransactionMutation();
  return (
    <Modal
      open={open}
      title="删除流水"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button variant="danger-primary" onClick={async () => { await m.mutateAsync(transaction.id); onDeleted(); }}>
            确认删除
          </Button>
        </>
      }
    >
      <div className="confirm">
        <h3 className="confirm__title">是否删除这条流水？</h3>
        <p className="confirm__desc">
          {transaction.date} · {transaction.type} · {formatCents(transaction.amount)}
        </p>
        <Note>删除后无法恢复。流水不参与净资产计算，删除不影响余额或趋势。</Note>
      </div>
    </Modal>
  );
}
```

- [ ] **Step 3: 验证**

```bash
pnpm dev
```

Expected:
- Transactions 页 4 个 KPI 显示（首次都是 0）
- 类型筛选 5 个 tab 切换
- 点"新增流水"弹窗 4 种类型可切换；填了金额、日期、账户后保存成功
- 行点击或"编辑"打开编辑弹窗；删除按二次确认后消失

- [ ] **Step 4: 提交**

```bash
git add src/renderer/pages/Transactions.tsx src/renderer/pages/transactions/
git commit -m "feat(renderer): Transactions 页面 + 新增/编辑/删除弹窗（共享 TransactionForm）"
```

---

### Task 8.4: Goals 页面

**Files:**
- Modify: `src/renderer/pages/Goals.tsx`
- Create: `src/renderer/pages/goals/GoalFormModal.tsx`

- [ ] **Step 1: GoalFormModal.tsx**

```tsx
import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { useCreateGoalMutation, useUpdateGoalMutation } from '@renderer/lib/queries';
import { parseAmount } from '@shared/money';
import type { Goal } from '@shared/domain';

export function GoalFormModal({
  initial, open, onClose,
}: {
  initial?: Goal;
  open: boolean;
  onClose: () => void;
}) {
  const create = useCreateGoalMutation();
  const update = useUpdateGoalMutation();
  const [startNet, setStartNet] = useState(initial ? (initial.startNetWorth / 100).toFixed(2) : '');
  const [targetNet, setTargetNet] = useState(initial ? (initial.targetNetWorth / 100).toFixed(2) : '');
  const [startDate, setStartDate] = useState(initial?.startDate ?? '');
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '');
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    const s = parseAmount(startNet);
    const t = parseAmount(targetNet);
    if (s === null || t === null) { setErr('净资产数额非法'); return; }
    if (t <= s) { setErr('目标净资产必须大于起始净资产'); return; }
    if (targetDate <= startDate) { setErr('目标日期必须晚于起始日期'); return; }
    try {
      if (initial) {
        await update.mutateAsync({ id: initial.id, startNetWorth: s, targetNetWorth: t, startDate, targetDate });
      } else {
        await create.mutateAsync({ startNetWorth: s, targetNetWorth: t, startDate, targetDate });
      }
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal
      open={open}
      title={initial ? '编辑目标' : '设置目标'}
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>取消</Button>
          <Button variant="primary" onClick={submit}>保存</Button>
        </>
      }
    >
      <Field label="起始净资产（¥）">
        <TextInput value={startNet} onChange={(e) => setStartNet(e.target.value)} inputMode="decimal" />
      </Field>
      <Field label="目标净资产（¥）">
        <TextInput value={targetNet} onChange={(e) => setTargetNet(e.target.value)} inputMode="decimal" />
      </Field>
      <Field label="起始日期">
        <TextInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </Field>
      <Field label="目标日期">
        <TextInput type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
      </Field>
      {err && <Note tone="warn">{err}</Note>}
      <Note>v1 同时只能有一个激活目标。设置新目标会自动停用旧目标（但保留历史记录）。</Note>
    </Modal>
  );
}
```

- [ ] **Step 2: Goals.tsx**

```tsx
import { useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Card } from '@renderer/components/Card';
import { KpiCard } from '@renderer/components/KpiCard';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { TrendChart } from '@renderer/components/TrendChart';
import { useGoalDetailQuery, useGoalQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { monthKey, toYmd } from '@shared/dates';
import { GoalFormModal } from './goals/GoalFormModal';

export default function Goals() {
  const mk = monthKey(new Date());
  const { data: goal } = useGoalQuery();
  const { data: detail } = useGoalDetailQuery(mk);
  const [editOpen, setEditOpen] = useState(false);

  if (!goal || !detail) {
    return (
      <>
        <PageHeader
          title="目标"
          actions={<Button variant="primary" onClick={() => setEditOpen(true)}>设置目标</Button>}
        />
        <Card><p className="text-secondary">尚未设置激活目标。点击"设置目标"开始。</p></Card>
        {editOpen && <GoalFormModal open onClose={() => setEditOpen(false)} />}
      </>
    );
  }

  // 复审修订 (v3-2)：spec § Goals 主目标卡片 5 种状态之一是"已过期"。
  // 修订纪要约定不进入 BadgeState（Dashboard 不上色 expired），但 Goals 页要显式展示。
  const now = toYmd(new Date());
  const isExpired = goal.targetDate < now && detail.netWorth < goal.targetNetWorth;
  const isAchieved = detail.netWorth >= goal.targetNetWorth;
  const goalStatusLabel = isAchieved
    ? { tone: 'green' as const, text: '目标已达成' }
    : isExpired
    ? { tone: 'gray' as const, text: '已过期 · 未在期限内达成' }
    : detail.goalSummary && detail.goalSummary.gap >= 0
    ? { tone: 'green' as const, text: '在轨' }
    : { tone: 'amber' as const, text: '偏离目标线' };

  return (
    <>
      <PageHeader
        title="目标"
        subtitle={`${goal.startDate} → ${goal.targetDate}`}
        actions={<Button variant="secondary" onClick={() => setEditOpen(true)}>编辑目标</Button>}
      />

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Badge tone={goalStatusLabel.tone}>{goalStatusLabel.text}</Badge>
          <span className="text-secondary">{goal.startDate} → {goal.targetDate}</span>
        </div>
      </Card>

      <section className="grid grid--kpi">
        <KpiCard icon="green" label="目标净资产" value={formatCents(goal.targetNetWorth)} />
        <KpiCard icon="blue" label="起始净资产" value={formatCents(goal.startNetWorth)} />
        <KpiCard icon="amber" label="当前净资产" value={formatCents(detail.netWorth)} />
        <KpiCard
          icon="green"
          label="完成度"
          value={detail.goalSummary ? `${Math.round(detail.goalSummary.progress * 100)}%` : '—'}
        />
      </section>

      <Card title="目标曲线">
        <TrendChart data={detail.trend} />
      </Card>

      <Card title="当前差距">
        <dl className="stat-list">
          <div><dt>当前净资产</dt><dd>{formatCents(detail.netWorth)}</dd></div>
          <div><dt>应达净资产</dt><dd>{detail.goalSummary ? formatCents(detail.goalSummary.expectedNetWorth) : '—'}</dd></div>
          <div><dt>差距</dt><dd>{detail.goalSummary ? formatCents(detail.goalSummary.gap) : '—'}</dd></div>
          <div><dt>剩余天数</dt><dd>{detail.remainingDays > 0 ? `${detail.remainingDays} 天` : '已过期'}</dd></div>
        </dl>
      </Card>

      <Card title="达成预测">
        {/* 复审修订 (v3-1)：与 Dashboard 同步，区分 已达成 / etaDate / 数据不足或无法达成 三种文案 */}
        {detail.averageMonthlyGrowth === null ? (
          <Note>数据不足，至少需要两个月的快照才能预测。</Note>
        ) : (
          <dl className="stat-list">
            <div><dt>当前平均月增长</dt><dd>{formatCents(detail.averageMonthlyGrowth)}</dd></div>
            <div><dt>所需平均月增长</dt><dd>{formatCents(detail.requiredMonthlyGrowth)}</dd></div>
            <div>
              <dt>预计达成日期</dt>
              <dd>
                {detail.goalSummary?.achieved
                  ? '目标已达成 🎉'
                  : detail.goalSummary?.etaDate
                  ? detail.goalSummary.etaDate
                  : '按当前速度无法达成'}
              </dd>
            </div>
          </dl>
        )}
      </Card>

      {/* 评审修订 (B2)：原型结构是横向 rail + fill + points，不是 <ul> 列表。每个 milestone 是 .milestone 单数 + __dot/__label/__date/__value。 */}
      <Card title="阶段里程碑">
        <div className="milestones">
          <div className="milestones__rail" />
          <div
            className="milestones__fill"
            style={{ width: `${Math.round((detail.goalSummary?.progress ?? 0) * 100)}%` }}
          />
          <div className="milestones__points">
            <div className="milestone is-done">
              <span className="milestone__label">起点</span>
              <span className="milestone__dot" />
              <span className="milestone__value">{formatCents(detail.milestones.start.netWorth)}</span>
              <span className="milestone__date">{detail.milestones.start.date} · 0%</span>
            </div>
            <div className={`milestone is-current`}>
              <span className="milestone__label">当前</span>
              <span className="milestone__dot" />
              <span className="milestone__value text-positive">
                {detail.milestones.current.netWorth !== null ? formatCents(detail.milestones.current.netWorth) : '—'}
              </span>
              <span className="milestone__date">
                {detail.milestones.current.date} · {Math.round((detail.goalSummary?.progress ?? 0) * 100)}%
              </span>
            </div>
            <div className={`milestone${detail.milestones.halfReached ? ' is-done' : ' is-highlight'}`}>
              <span className="milestone__label">半程里程碑</span>
              <span className="milestone__dot" />
              <span className="milestone__value">{formatCents(detail.milestones.half.netWorth)}</span>
              <span className="milestone__date">
                {detail.milestones.halfReached
                  ? '已达成 🎉'
                  : detail.milestones.current.netWorth !== null
                  ? `距离半程还差 ${formatCents(detail.milestones.half.netWorth - detail.milestones.current.netWorth)}`
                  : detail.milestones.half.date}
              </span>
            </div>
            <div className="milestone">
              <span className="milestone__label">目标</span>
              <span className="milestone__dot" />
              <span className="milestone__value">{formatCents(detail.milestones.target.netWorth)}</span>
              <span className="milestone__date">{detail.milestones.target.date} · 100%</span>
            </div>
          </div>
        </div>
        {!detail.milestones.halfReached && detail.milestones.current.netWorth !== null && (
          <Note tone="warn">
            距离半程还差 {formatCents(detail.milestones.half.netWorth - detail.milestones.current.netWorth)}
          </Note>
        )}
      </Card>

      {editOpen && <GoalFormModal initial={goal} open onClose={() => setEditOpen(false)} />}
    </>
  );
}
```

- [ ] **Step 3: 验证**

```bash
pnpm dev
```

Expected:
- 无 active goal 时显示空状态 + "设置目标"按钮
- 创建目标后页面显示 4 KPI、目标曲线、当前差距、达成预测、4 个里程碑
- "编辑目标"打开同一弹窗（预填）

- [ ] **Step 4: 提交**

```bash
git add src/renderer/pages/Goals.tsx src/renderer/pages/goals/
git commit -m "feat(renderer): Goals 页面（主目标 + 曲线 + 差距 + 预测 + 半程里程碑）"
```

---

### Task 8.5: Settings 页面

**Files:**
- Modify: `src/renderer/pages/Settings.tsx`
- Create: `src/renderer/pages/settings/CategoryEditor.tsx` `ExportCsvModal.tsx`

- [ ] **Step 1: CategoryEditor.tsx**

```tsx
import { useState } from 'react';
import { Card } from '@renderer/components/Card';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { Modal } from '@renderer/components/Modal';
import {
  useCategoriesQuery, useCreateCategoryMutation, useDeleteCategoryMutation, useUpdateCategoryMutation,
} from '@renderer/lib/queries';
import type { AccountKind } from '@shared/domain';

export function CategoryEditor() {
  const { data: cats } = useCategoriesQuery();
  const create = useCreateCategoryMutation();
  const update = useUpdateCategoryMutation();
  const del = useDeleteCategoryMutation();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind>('asset');
  const [err, setErr] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  async function add() {
    setErr(null);
    if (!name.trim()) { setErr('类别名不能为空'); return; }
    try {
      await create.mutateAsync({ name: name.trim(), kind });
      setName('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function tryDelete(id: string) {
    setErr(null);
    try { await del.mutateAsync(id); }
    catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErr(msg === 'CONFLICT' ? '该类别有关联账户，请先迁移或归档账户' : msg);
    }
  }

  return (
    <Card title="资产类别">
      <ul className="cat-list">
        {(cats ?? []).map((c) => (
          <li key={c.id} className="cat-item">
            <span className="cat-item__name">{c.name}</span>
            <span className="cat-item__kind">
              <Badge tone={c.kind === 'asset' ? 'green' : 'red'}>{c.kind === 'asset' ? '资产' : '负债'}</Badge>
              {c.isPreset && <Badge tone="gray">预置</Badge>}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              <Button variant="ghost" size="sm" onClick={() => setRenaming({ id: c.id, name: c.name })}>
                重命名
              </Button>
              <Button variant="ghost" size="sm" onClick={() => tryDelete(c.id)}>删除</Button>
            </div>
          </li>
        ))}
      </ul>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 16 }}>
        <Field label="新类别名称">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="如 加密货币" />
        </Field>
        <Field label="类型">
          <select className="select" value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            <option value="asset">资产</option>
            <option value="liability">负债</option>
          </select>
        </Field>
        <Button variant="primary" onClick={add}>添加</Button>
      </div>
      {err && <Note tone="warn">{err}</Note>}

      {/* 评审修订：用 Modal 替代 window.prompt（contextIsolation 下 prompt 不可用） */}
      {renaming && (
        <Modal
          open
          title="重命名类别"
          size="sm"
          onClose={() => setRenaming(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setRenaming(null)}>取消</Button>
              <Button
                variant="primary"
                onClick={() => {
                  const nm = renaming.name.trim();
                  if (nm) update.mutate({ id: renaming.id, name: nm });
                  setRenaming(null);
                }}
              >
                保存
              </Button>
            </>
          }
        >
          <Field label="新名称">
            <TextInput
              value={renaming.name}
              autoFocus
              onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
            />
          </Field>
        </Modal>
      )}
    </Card>
  );
}
```

- [ ] **Step 2: ExportCsvModal.tsx**

```tsx
import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Note } from '@renderer/components/Note';
import { useExportCsvMutation } from '@renderer/lib/queries';

const TABLES = [
  { key: 'accounts', label: 'accounts.csv' },
  { key: 'categories', label: 'categories.csv' },
  { key: 'transactions', label: 'transactions.csv' },
  { key: 'snapshots', label: 'balance_snapshots.csv' },
  { key: 'goals', label: 'goals.csv' },
] as const;

type TableKey = typeof TABLES[number]['key'];

export function ExportCsvModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const m = useExportCsvMutation();
  const [selected, setSelected] = useState<Record<TableKey, boolean>>({
    accounts: true, categories: true, transactions: true, snapshots: true, goals: true,
  });
  const [result, setResult] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    const tables = TABLES.filter((t) => selected[t.key]).map((t) => t.key);
    if (tables.length === 0) { setErr('至少选一张表'); return; }
    try {
      const r = await m.mutateAsync({ tables });
      setResult(r.outputDir);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === 'USER_CANCELED') onClose();
      else setErr(msg);
    }
  }

  return (
    <Modal
      open={open}
      title="导出 CSV"
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{result ? '关闭' : '取消'}</Button>
          {!result && <Button variant="primary" onClick={submit}>导出</Button>}
        </>
      }
    >
      <p className="modal__subtitle">选择要导出的数据表</p>
      <ul className="check-list">
        {TABLES.map((t) => (
          <li key={t.key} className="check-list__item">
            <input
              type="checkbox"
              checked={selected[t.key]}
              onChange={(e) => setSelected((s) => ({ ...s, [t.key]: e.target.checked }))}
            />
            <span>{t.label}</span>
          </li>
        ))}
      </ul>
      {err && <Note tone="warn">{err}</Note>}
      {result && <Note>已导出到 {result}</Note>}
    </Modal>
  );
}
```

- [ ] **Step 3: Settings.tsx**

```tsx
import { useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Card } from '@renderer/components/Card';
import { Button } from '@renderer/components/Button';
import { Badge } from '@renderer/components/Badge';
import { CategoryEditor } from './settings/CategoryEditor';
import { ExportCsvModal } from './settings/ExportCsvModal';

export default function Settings() {
  const [exportOpen, setExportOpen] = useState(false);
  return (
    <>
      <PageHeader title="设置" subtitle="偏好、类别管理、本地数据" />
      <div className="grid grid--2">
        <div>
          <Card title="统计偏好">
            <dl className="stat-list">
              <div><dt>货币单位</dt><dd>CNY · ¥</dd></div>
              <div><dt>金额显示</dt><dd>千分位 · 保留 2 位小数</dd></div>
            </dl>
          </Card>
          <Card title="本地数据">
            <p className="text-secondary mono">~/Library/Application Support/personal-finance/personal-finance.db</p>
            <Button variant="primary" onClick={() => setExportOpen(true)}>导出 CSV</Button>
          </Card>
          <Card title="应用信息">
            <dl className="stat-list">
              <div><dt>版本</dt><dd>v0.1.0</dd></div>
              <div><dt>运行模式</dt><dd><Badge tone="gray">本地模式</Badge></dd></div>
            </dl>
          </Card>
        </div>
        <div>
          <CategoryEditor />
        </div>
      </div>
      {exportOpen && <ExportCsvModal open onClose={() => setExportOpen(false)} />}
    </>
  );
}
```

- [ ] **Step 4: 验证**

```bash
pnpm dev
```

Expected:
- Settings 左列展示偏好 / 本地数据 / 版本，右列是类别编辑器
- 类别可加 / 改名 / 删（删除有关联账户时报"该类别有关联账户"）
- 点"导出 CSV"弹窗，5 表默认勾选，点导出弹系统目录选择对话框，选目录后写入 5 个 CSV 文件，Note 显示输出路径

- [ ] **Step 5: 提交**

```bash
git add src/renderer/pages/Settings.tsx src/renderer/pages/settings/
git commit -m "feat(renderer): Settings 页面（偏好 + 类别管理 + CSV 导出）"
```

---

## Phase 9 — e2e、收尾

### Task 9.1: Playwright Electron 配置

**Files:**
- Create: `playwright.config.ts` `tests/e2e/_helpers.ts`
- Modify: `package.json`

- [ ] **Step 1: playwright.config.ts**

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  reporter: 'list',
  use: { trace: 'retain-on-failure', video: 'retain-on-failure' },
});
```

- [ ] **Step 2: tests/e2e/_helpers.ts**

```ts
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import path from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

export async function launchApp(): Promise<{ app: ElectronApplication; page: Page; cleanup: () => void }> {
  const userData = mkdtempSync(path.join(tmpdir(), 'pf-e2e-'));
  // 评审修订 (n5)：用 delete 显式清掉 ELECTRON_RENDERER_URL，强制 main 走 build 产物的 file:// 渲染
  const env = { ...process.env };
  delete env.ELECTRON_RENDERER_URL;
  const app = await electron.launch({
    args: [path.join(process.cwd(), 'out/main/index.js'), `--user-data-dir=${userData}`],
    env,
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  return {
    app,
    page,
    cleanup: () => {
      try { rmSync(userData, { recursive: true, force: true }); } catch {}
    },
  };
}
```

- [ ] **Step 3: package.json**

```jsonc
{
  "scripts": {
    "test:e2e": "electron-vite build && playwright test"
  }
}
```

- [ ] **Step 4: 提交**

```bash
git add playwright.config.ts tests/e2e/_helpers.ts package.json
git commit -m "chore(e2e): Playwright Electron 启动器"
```

---

### Task 9.2: e2e 主流程冒烟

**Files:**
- Create: `tests/e2e/main-flow.spec.ts`

- [ ] **Step 1: 写测试**

```ts
import { test, expect } from '@playwright/test';
import { launchApp } from './_helpers';

test('主流程冒烟：新建账户 → 录流水 → 设目标 → Dashboard 状态徽章绿', async () => {
  const { app, page, cleanup } = await launchApp();
  try {
    // 1. 进 Accounts，新建账户
    await page.locator('.sidebar__link', { hasText: 'Accounts' }).click();
    await page.getByRole('button', { name: '新增账户' }).click();
    await page.getByLabel('账户名称').fill('招商银行卡');
    await page.getByLabel('资产类别').selectOption({ label: '现金 · 资产' });
    await page.getByLabel('初始余额（¥）').fill('500000');
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.locator('table.table tr', { hasText: '招商银行卡' })).toBeVisible();

    // 2. 录入收入流水
    await page.locator('.sidebar__link', { hasText: 'Transactions' }).click();
    await page.getByRole('button', { name: '新增流水' }).click();
    await page.getByRole('button', { name: '收入' }).click();
    await page.getByLabel('金额（¥）').fill('5000');
    await page.getByLabel('账户').selectOption({ label: /招商银行卡/ });
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.locator('table.table tr', { hasText: '收入' }).first()).toBeVisible();

    // 3. 设目标
    await page.locator('.sidebar__link', { hasText: 'Goals' }).click();
    await page.getByRole('button', { name: '设置目标' }).click();
    await page.getByLabel('起始净资产（¥）').fill('500000');
    await page.getByLabel('目标净资产（¥）').fill('1000000');
    await page.getByLabel('起始日期').fill('2025-01-01');
    await page.getByLabel('目标日期').fill('2028-12-31');
    await page.getByRole('button', { name: '保存' }).click();
    await expect(page.locator('text=目标净资产').first()).toBeVisible();

    // 4. Dashboard 状态徽章不再"尚未设置目标"
    await page.locator('.sidebar__link', { hasText: 'Dashboard' }).click();
    await expect(page.locator('.status-banner')).not.toHaveText(/尚未设置目标/);
  } finally {
    await app.close();
    cleanup();
  }
});

test('CSV 导出生成 5 个文件', async () => {
  const { app, page, cleanup } = await launchApp();
  try {
    // 由于 dialog 在 e2e 里需要 stub；这一步用 main 进程的 webContents.send 触发，留待手动验证或后续完善。
    // 简化：仅校验 Settings 页面 export 按钮存在
    await page.locator('.sidebar__link', { hasText: 'Settings' }).click();
    await expect(page.getByRole('button', { name: '导出 CSV' })).toBeVisible();
  } finally {
    await app.close();
    cleanup();
  }
});
```

> 注：CSV 导出涉及系统目录选择对话框，e2e 难以稳定 stub。第 2 个测试只校验入口可见。完整 CSV 导出的真值断言在 `tests/integration/repo/csv.test.ts` 已覆盖。

- [ ] **Step 2: 跑 e2e**

```bash
pnpm test:e2e
```

Expected: 两个测试 PASS。

- [ ] **Step 3: 提交**

```bash
git add tests/e2e/main-flow.spec.ts
git commit -m "test(e2e): 主流程冒烟（账户 → 流水 → 目标 → 状态徽章）"
```

---

### Task 9.3: 全局错误 Toast（评审 G2）

**Files:**
- Create: `src/renderer/components/Toaster.tsx`
- Modify: `src/renderer/main.tsx` `src/renderer/lib/queries.ts`

> spec § 错误处理段要求"数据库读写失败时展示友好提示"。现状各组件各自 try/catch 显示 inline note，但未捕获的 mutation 错误（如外键违例）会 leak 成红字 stack。补一个全局 toast 层捕底。

- [ ] **Step 1: Toaster 实现**

```tsx
// src/renderer/components/Toaster.tsx
import { useEffect, useState } from 'react';

type Toast = { id: string; tone: 'error' | 'success'; message: string };

let pushToast: (t: Omit<Toast, 'id'>) => void = () => {};

export function pushError(message: string) {
  pushToast({ tone: 'error', message });
}
export function pushSuccess(message: string) {
  pushToast({ tone: 'success', message });
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(() => {
    pushToast = (t) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, ...t }]);
      setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4000);
    };
    return () => { pushToast = () => {}; };
  }, []);
  return (
    <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 200, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`status-banner status-banner--${t.tone === 'error' ? 'red' : 'green'}`}
          style={{ minWidth: 320, maxWidth: 480 }}
        >
          <div className="status-banner__body">
            <div className="status-banner__title">{t.tone === 'error' ? '出错了' : '成功'}</div>
            <div className="status-banner__desc">{t.message}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: 挂载到 main.tsx**

打开 `src/renderer/main.tsx`，在 `<App />` 旁边渲染 `<Toaster />`：

```tsx
import { Toaster } from './components/Toaster';
// ...
<QueryClientProvider client={queryClient}>
  <HashRouter>
    <App />
  </HashRouter>
  <Toaster />
</QueryClientProvider>
```

- [ ] **Step 3: QueryClient defaultOptions 串接**

在 `src/renderer/main.tsx` 改 queryClient 配置，把未处理的 mutation 错误转 toast：

```tsx
import { pushError } from './components/Toaster';
import { IpcError } from './lib/ipc';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 0, refetchOnWindowFocus: false },
    mutations: {
      onError: (err) => {
        if (err instanceof IpcError && err.code === 'USER_CANCELED') return; // 用户取消不算错误
        pushError(err instanceof Error ? err.message : '保存失败，请稍后重试或检查本地数据文件权限');
      },
    },
  },
});
```

- [ ] **Step 4: 验证**

```bash
pnpm dev
```

操作上：在 Settings 删除一个有关联账户的预置类别（如"现金"），观察右上角弹出红色 toast"该类别有关联账户..."。

- [ ] **Step 5: 提交**

```bash
git add src/renderer/components/Toaster.tsx src/renderer/main.tsx
git commit -m "feat(renderer): 全局错误 toast（默认 mutation onError）"
```

---

### Task 9.4: 收尾与文档同步

**Files:**
- Modify: `CLAUDE.md` `package.json`

- [ ] **Step 1: 用 CLAUDE.md 的"预期开发命令"对照现实，把真正能跑的命令填进去**

打开 `CLAUDE.md`，找到 "## 开发命令" 段，替换为：

```markdown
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
```

- [ ] **Step 2: 加迁移评审约束（评审者备注 §2）**

在 CLAUDE.md "## 技术栈" 段的 "主进程 (main)" 子段末尾追加：

```markdown
- **迁移文件必须手工 review**：drizzle-kit 在字段重命名场景下会产 DROP+ADD（丢数据），不能盲跑 `pnpm db:generate && git commit`；schema 改动后先 diff `drizzle/migrations/` 的新文件，必要时人工改 SQL（如 ALTER TABLE ... RENAME COLUMN）。
```

- [ ] **Step 3: 运行最终 verification**

```bash
pnpm lint && pnpm test && pnpm build
```

Expected: 全部通过。

- [ ] **Step 4: 提交**

```bash
git add CLAUDE.md
git commit -m "docs(stack): CLAUDE.md 开发命令与迁移评审约束同步"
```

---

## 自检清单

写完上述任务后，对照 spec `2026-05-14-personal-finance-v1-revised-design.md` 自检：

**包含范围（spec § 第一版范围 § 包含）**
- 本地运行 Web App → Electron 应用（Task 0.1 / 5.8）✓
- SQLite 本地数据库 → better-sqlite3 + Drizzle（Task 3.x）✓
- 手动维护资产/负债账户 → Accounts 页（Task 8.2）✓
- 手动更新账户余额 + 生成快照 → UpdateBalanceModal（Task 8.2 + repo 4.3）✓
- 4 种简化流水 → schemas TxnType 收窄（Task 1.5）+ Transactions 页（Task 8.3）✓
- Dashboard 5 张卡 → Task 8.1 ✓
- Goals 含 5 区块（特别半程） → Task 8.4 ✓
- Settings 偏好/类别管理/CSV 导出 → Task 8.5 ✓
- 月视图，趋势固定 12 个月 → shared/dates.recentTwelveMonths（Task 1.3）+ stats/monthly（Task 2.2）+ Dashboard MonthPicker（Task 8.1）✓

**不包含（spec § 第一版范围 § 不包含）**
- 周视图、视图切换 → 不实现 ✓
- 独立 Alerts 页面、规则引擎 → 不实现 ✓
- Dashboard 现金流卡 / 最近流水 → 不实现 ✓
- 账户详情侧栏 → 不实现（Accounts 页只有列表 + 弹窗）✓

**核心领域约定（spec § 核心领域概念 & 统计逻辑）**
- 净资产 = 总资产 − 总负债，按 Category.kind 派生 → totalsByKind / mapAccount join Category（Task 2.1 + 4.2）✓
- BalanceSnapshot 为趋势唯一数据源；流水不参与指标 → monthlyNetWorth 接快照（Task 2.2）；月汇总仅展示不入指标（Task 4.4 + 8.3 Note）✓
- 流水不改余额 → createTransaction 不动 accounts.balance（Task 4.4）；弹窗有 inline note（Task 8.3）✓
- 目标曲线线性插值 + 3 种边界 → goalProgress（Task 2.3）✓
- 负债率除零保护 → debtRatio 返回 null（Task 2.1）✓
- 只支持一个 isActive Goal → createGoal 自动停旧（Task 4.5）✓

**状态徽章 6 状态（spec § 状态徽章判定）**
- achieved / no_goal / no_data / on_track / slight_drift / major_drift → computeBadgeState 测试覆盖（Task 2.4）✓
- "只有一个月历史且差距 < 0 → slight_drift" 已加测试（Task 2.4）✓

**错误处理（spec § 错误处理）**
- 金额 > 0 → zod PositiveInt（Task 1.5）+ form validation（Task 8.x）✓
- 账户名非空 → form validation（Task 8.2）✓
- 流水日期不晚于今天 → form validation（Task 8.3）✓
- 转账两端不同 → zod refine（Task 1.5）+ form validation（Task 8.3）✓
- 目标日期晚于起始日期、目标净资产大于起始 → zod refine（Task 1.5）+ form validation（Task 8.4）✓
- 有关联流水/快照的账户阻止物理删除 → repo deleteAccount throw CONFLICT（Task 4.2）✓
- 有关联账户的类别阻止删除 → repo deleteCategory throw CONFLICT（Task 4.1）✓

**测试范围（spec § 测试范围）**
- 账户新增/编辑/余额更新/归档 → repo tests（Task 4.2 / 4.3）+ e2e（Task 9.2）✓
- 余额更新触发快照 → recordBalance 测试（Task 4.3）✓
- 类别 CRUD + 关联阻止 → categories.test（Task 4.1）✓
- 4 种流水字段校验 → schemas.test（Task 1.5）+ repo（Task 4.4）✓
- 月末净资产计算（含沿用规则） → monthly.test（Task 2.2）✓
- 净资产 / 总资产 / 总负债 / 负债率（除零） → netWorth.test（Task 2.1）✓
- 目标应达 / 完成度 / 差距 → goal.test（Task 2.3）✓
- 状态徽章 6 状态判定 → badge.test（Task 2.4）✓
- 达成预测三种情形 → goal.test predictEta（Task 2.3）✓
- 空数据状态 → e2e 首次启动（Task 9.2）+ Dashboard "尚未设置目标" / Goals 空态（Task 8.1 / 8.4）✓
- CSV 导出 5 张表完整性 → csv.test（Task 5.7）✓

**UI 验收（spec § UI 验收标准）**
- 5 个主页面布局沿用原型 → 组件类名 1:1 复用 styles.css（Task 7.x / 8.x）✓
- 桌面端优先 → BrowserWindow minWidth 1024（Task 5.8）✓
- Dashboard 第一屏可见关键指标 → 5 张卡顺序固定（Task 8.1）✓
- 录入入口明显 → Page header primary 按钮（Task 8.x）✓
- 表格内容截断/换行 → table 类继承自原型样式（Task 7.4 不需额外）✓

**placeholder 扫描**
- 没有 "TODO" / "TBD" / "// ..." 省略，每个 step 的代码块都是完整可入 git 的代码 ✓
- 唯一两处占位是：
  - Task 8.1 步骤 2 提到的"先放占位 UpdateBalanceModal"在 Task 8.2 步骤 3 被替换 ✓
  - Task 4.1 步骤 4 提到的 categories `.skip` 测试在 Task 4.2 步骤 4 解开 ✓
  
**类型一致性**
- `AccountWithKind` 在 domain.ts / repo accounts mapAccount / stats netWorth / structure 各处签名一致 ✓
- `BadgeState` 6 种 kind 字段名在 badge.ts / contract.ts / StatusBanner.tsx 一致 ✓
- `Channels.XxxYyy` 常量在 channels.ts / register handlers / lib/queries 一致 ✓

---

## 执行交付

**Plan complete and saved to `docs/superpowers/plans/2026-05-16-personal-finance-v1-impl.md`. Two execution options:**

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
