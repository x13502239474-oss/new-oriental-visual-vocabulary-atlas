# Visual Vocabulary Atlas · 验收与测试报告

- 日期：2026-12-18；2026-12-19 增补宽屏分页栏改造
- 测试对象：`site/`（版本 `vva-v1.2.0-rail`，**全部 1,842 词影像就绪**）
- 环境：Windows，Node + Playwright-Core 驱动本机 Chrome（headless），`python -m http.server 4173 --directory site`
- 截图目录：`audit/screens/`（桌面 1366×900）、`audit/screens/mobile/`（iPhone 390×844，DPR 2）
- 原始日志：`audit/log-*.txt`；拼版与图解预览：`audit/previews/`

## 1. 自动化测试结果

| 套件 | 脚本 | 覆盖内容 | 结果 |
| --- | --- | --- | --- |
| 冒烟 | `scripts/e2e-smoke.cjs` | 首页、图谱分页、搜索、详情收藏/认识/已掌握/下一词/返回图谱、词库中英文搜索/词性/收藏筛选、进度指标 | 全部通过，控制台 0 错误 |
| 全流程 | `scripts/e2e-flows.cjs` | Study 三模式（英译中、看图忆词、图像识别含拼写核对）、快捷键、总结页、只复习不认识；Review 六个分类计数与排序、收藏、开始复习、退出/完成返回；Progress 指标、14 天柱状图、持久化、导出、导入合并（较新覆盖、较旧不覆盖、未知 ID 忽略、非法 JSON 报错）、重置取消/确认、安装弹层 | **70 / 70** |
| 移动端 | `scripts/e2e-mobile.cjs` | 390×844 无横向溢出；图谱 2 列；固定 tabbar 不遮挡内容；详情返回 44px 触控；学习按钮 ≥ 44px；iOS 安装说明；安全区 CSS 与 `viewport-fit=cover` | **38 / 38** |
| PWA | `scripts/e2e-pwa.cjs` | Manifest 字段与图标可达；SW 激活并控制页面；缓存仅 1 个版本、177 项（17 壳 + 160 张预缓存图：137 WebP + 23 SVG）；离线刷新首页、图谱、详情图、看图忆词均可用；离线提示条；恢复联网；iOS meta | **26 / 26** |
| 宽屏分页栏 | `scripts/e2e-pager.cjs` | 1707px 下图谱/词库分页固定在词卡右侧空白区（竖排、随滚动悬浮于顶栏下方）、上下页与页码点击生效、1440px 启用、1439/1366/390px 回退到列表下方居中、无横向溢出 | **23 / 23** |
| 兼容迁移 | `scripts/e2e-migration.cjs` | 旧键 `vva-progress` / `wordProgress` 按词头迁移且不覆盖 `vva:v1`；旧键保留不删除；已迁移标记防重复；禁用 localStorage 时进入「仅内存模式」仍可操作 | **11 / 11** |

## 2. 测试中发现并修复的问题

1. **Service Worker 未注册（严重）**：`setupPwa()` 在 `fetch(words.json)` 之后才执行，此时 `window.load` 往往已触发，导致 `addEventListener('load', register)` 永不执行。改为 `document.readyState === 'complete'` 时立即注册，否则再监听 `load`。修复后 SW 正常激活并接管页面，离线可用。
2. **从详情返回图谱残留搜索词**：`applyRoute` 仅在 URL 带 `q` 时赋值，导致从搜索进入详情再返回后标题与搜索词不一致。改为每次按 URL 参数重置 `unit/page/q/filter`。
3. **复习会话退出后落在学习设置页**：新增 `exitSession()`，复习来源的会话退出或总结页主按钮均回到原 `#/review?tab=…`。
4. **移动端详情返回按钮触控高度不足**（36.8px）：提升为 44px 并调整内边距。
5. **全局 `scroll-behavior: smooth` 影响切页定位**：移除，路由切换即时回到顶部。
6. **`public/` 早期 emoji 方案残留目录**：已清理。
7. **宽屏分页按钮太靠下**：原分页条在 20 张词卡下方（约 y=1345px），2560px 显示器上词卡右侧有大片空白。新增 `.atlas-body` / `.lib-body` 两列容器，把 `.pager` 移入右侧空白区并改为竖向 Sticky 栏（≥1440px 生效），窄屏保持原样；SW 版本升至 `vva-v1.2.0-rail`。
8. **全量影像后测试预期过时**：`e2e-flows.cjs` 原按 48 词样板阶段（Unit 1 仅 8 张图）编写，全量后 Unit 1 全部 57 词均有图、每组 10 词、复习默认进入看图忆词模式；已按全量数据更新断言并通过。`e2e-pwa.cjs` 的预缓存断言由 48 项更新为 160 项（137 WebP + 23 SVG）。

## 3. 人工视觉验收要点（截图）

- 全量交付截图：`final-home.png`、`final-atlas.png`、`final-detail-diagram.png`、`final-detail-photo.png`、`final-progress.png`
- 桌面：`home-desktop.png`、`atlas-desktop.png`、`detail-desktop.png`、`library-desktop.png`、`study-setup-desktop.png`、`review-desktop.png`、`progress-desktop.png`
- 全流程：`flow-study-en-zh.png`、`flow-study-visual.png`、`flow-study-visual-revealed.png`、`flow-study-image-spell.png`、`flow-summary.png`、`flow-review-pending.png`、`flow-review-recent.png`、`flow-review-summary.png`、`flow-progress.png`、`flow-reset-modal.png`
- 移动端：`mobile/01-home.png` … `mobile/10-install-modal.png`
- 宽屏分页栏：`rail-1707-atlas-p1.png`、`rail-1707-atlas-scrolled.png`、`rail-1707-library.png`、`rail-2560-atlas-p1.png`、`rail-1366-atlas-p1.png`
- 影像质检：`audit/previews/sheet-004..101.jpg`（98 张写实拼版逐格核对）、`audit/previews/typo-01..12.jpg`（版式图解分类核对）

设计符合规范：深海军蓝顶部横幅、白色纸面、浅青绿边框、深蓝灰英文；Fraunces / Manrope / JetBrains Mono 本地字体；4:3 影像卡片、左上编号、图下词名；无大面积黄色、无过度圆角、无装饰性统计图表。写实摄影与版式图解共用同一纸面底色与陶土 / 青绿点缀色，网格混排时保持统一。

## 4. 数据核验

- 1,842 词 / 32 Word List，唯一词头 1,842，音标覆盖 1,842；笔记 1,612 词 2,332 条；原书例句 0 条（界面如实标注）。
- 影像：`ready = 1,842 / 1,842` —— 写实摄影 1,604（样板 48 + 全量 98 张拼版 1,556）+ 原创版式图解 238；`site/images/words/` 实际文件 1,604 `.webp` + 238 `.svg`，与 manifest 逐条核对无缺失。
- 前端 `site/data/words.json`（约 1.7 MB）中每词均含 `id, index, unit, unitTitle, unitIndex, headword, phonetics, variants, senses, notes, examples, posTags, letter, image, search`。
- 词库搜索「苹果」命中 apple / pineapple 等 2 条；词性 `num.` 40 条（分页 40/页）。

## 5. 尚未完成 / 后续

- 仓库推送后需在 GitHub 仓库 Settings → Pages 将 Source 设为 GitHub Actions，由 `.github/workflows/deploy-pages.yml` 发布 `site/`。
- 可选优化：将 `generated/sheets/` 原始 4K 拼版存至外部备份（已加入 `.gitignore`，不随仓库发布）；如后续发现个别写实格图文不符，可按 `data/full-sheets.json` 定位到具体拼版单独重生成并切图。
