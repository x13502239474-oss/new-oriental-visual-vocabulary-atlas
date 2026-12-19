# New Oriental Visual Vocabulary Atlas · 新东方初中英语视觉词汇图谱

> **One Word. One Image. One Memory.**

基于俞敏洪《初中英语词汇词根 + 联想记忆法（乱序便携版）》EPUB 原文构建的纯静态 PWA。
完整保留原书 **32 个 Word List、1,842 个正文词条** 的拼写、音标、词性、中文释义与全部词根联想 / 搭配 / 辨析笔记，并以「写实影像 + 知识图谱」的方式组织成可安装、可离线、可追踪进度的学习工具。

- 线上地址：**https://x13502239474-oss.github.io/new-oriental-visual-vocabulary-atlas/**
- 源码仓库：https://github.com/x13502239474-oss/new-oriental-visual-vocabulary-atlas
- 站点目录：`site/`（可直接部署到 GitHub Pages / 任意静态托管）
- 当前阶段：**全部 1,842 词均已配图** —— 1,604 张 MiniMax H3 写实摄影 + 238 张原创版式图解（见「影像生产」）
- 学习数据：全部保存在本机浏览器 `localStorage`（key `vva:v1`），支持导出 / 导入合并与旧版记录兼容迁移

---

## 1. 功能一览

| 模块 | 路由 | 说明 |
| --- | --- | --- |
| 首页 | `#/` | 品牌横幅、精选图版、总词数 / 已学 / 已掌握 / 今日、今日一词、模块导航 |
| Visual Atlas 视觉图谱 | `#/atlas?unit=&page=&q=&filter=` | 严格按原书 Word List 1–32 组织；每页 20 词，桌面 4/5 列、平板 3 列、手机 2 列；4:3 影像、左上编号、英文词名、掌握状态标记；单元目录弹层、分页（宽屏 ≥1440px 时分页按钮移至词卡右侧空白区，做成随滚动固定的竖向工具栏；窄屏仍在列表下方居中）、上一单元 / 下一单元、英文与中文搜索、已掌握 / 未掌握 / 收藏筛选 |
| 单词详情 | `#/word/<id>` | 大图（4:3）、编号与单元、词头、音标、美式发音（Web Speech API）、词性、原书释义、原书词根 / 联想 / 搭配 / 辨析（按类型分组）、原书未收录例句的明确说明、收藏、认识 / 不认识 / 已掌握、上一词 / 下一词、来源返回、沉浸阅读 |
| Word Library 文字词库 | `#/library` | A–Z 字母索引、单元、词性、学习状态、收藏筛选，英文与中文释义搜索，每页 40 条，行内收藏 / 掌握操作 |
| Study Mode 学习模式 | `#/study` | A 看图忆词 / B 英译中 / C 图像识别（首字母提示 + 拼写核对）；顺序 / 随机 / 指定单元；每组 10 / 20 / 30 词；显示答案 → 不认识 / 认识 / 已掌握；空格与 1/2/3 快捷键；总结页可「只复习不认识的词」 |
| Review 复习中心 | `#/review?tab=` | 待复习、未学习、学习中、已掌握、收藏、最近学习；待复习队列「不认识」优先，其余按最近学习时间由远到近；可直接开始复习一组（≤20 词） |
| My Progress 学习进度 | `#/progress` | 已学习 / 已掌握 / 学习中 / 待复习 / 收藏 / 今日学习；最近 14 天柱状图；32 个单元掌握进度；导出 JSON、导入合并、安装引导、重置确认；影像制作进度 |
| PWA | — | Web App Manifest、Service Worker 离线缓存、安装引导（Android / 桌面安装提示与 iOS Safari 步骤）、离线提示条、更新提示 |

**学习记录字段（每词独立）**：`status`（new / learning / mastered）、`confidence`（know / unknown）、`favorite`、`views`、`correct`、`wrong`、`lastStudied`、`masteredAt`、`firstStudied`；另有按日 `daily[YYYY-MM-DD] = { ids, sessions }`。
刷新、关闭浏览器、重开 PWA 均不丢失；导出 JSON 可跨设备导入，合并规则为「`lastStudied` 较新者胜出」，不会清空本机已有记录。

---

## 2. 原始资料完整性

来源：`初中英语词汇词根 联想记忆法(乱序便携版) (俞敏洪).epub`（SHA-256 `26670e45…eb14f2`）。
提取脚本：`scripts/extract_source.py` → `data/source-words.json`；审计结果：`audit/source-audit.json`。

| 项目 | 结果 |
| --- | --- |
| Word List 单元 | 32（严格对应原书 `text00003.html`–`text00034.html`） |
| 正文词条 | 1,842（大小写不敏感去重后仍为 1,842，0 重复） |
| 音标 | 1,842 / 1,842（`duty` 的音标原书印在笔记段开头，已迁入 `phonetics` 并保留原文） |
| 带原书笔记的词条 | 1,612，共 2,332 条（记忆方法 566 / 派生词 367 / 辨析 188 / 用法 417 / 搭配 794） |
| 原书例句段落 | **0 条**（原书为词根联想记忆体例，不含例句；界面明确标注「原书未收录」，不伪造例句） |
| 索引与正文差异 | 书末索引 1,843 条，仅 `fifty` 为索引独有、正文不存在；正文无索引缺失词 |

所有词头、音标、词性、释义、笔记文字均逐字保留；`toward(s)`、`math/maths`、`a/an`、`Mr.`、`OK`、`yog(h)urt` 等特殊词头原样保留，`mom（=mum）` 提取为 `variants`，`wind` / `research` 多音标多义项与 `round` 多词性均按原书拆分呈现。

---

## 3. 影像生产

### 3.1 方案与完成情况
- **写实摄影（1,604 词）**：MiniMax H3（`minimax-image-h3`，4K）按 4×4 摄影拼版生成（4096×3072，16 格 1024×768），提示词模板统一为「4×4 contact sheet，16 个独立写实编辑摄影画面，无文字无水印，自然柔光、低饱和大地色、浅景深」，每个词单独描述其主体与情境。
- 切图：`scripts/slice_sheets.mjs`（sharp）→ 4×4 切分、内缩 10px 去白边、中心裁 4:3、输出 800×600 WebP（q82）至 `site/images/words/<wordId>.webp`。
- 生产记录：`data/full-plan.json`（98 张拼版与每版词序）+ `data/full-sheets.json`（已生成拼版）+ `generated/sheets/sheet-004..101.jpg`；每张拼版生成 800px 预览（`audit/previews/sheet-*.jpg`）逐格核对图文相符。样板 48 词见 `data/pilot-sheets.json` / `data/pilot-alts.json`。
- **原创版式图解（238 词）**：数词（基数 0–90 / 千 / 百万、序数 1st–20th / 30th）、人称 / 物主 / 反身 / 指示 / 疑问 / 不定代词、41 个介词与副词、18 个连词、13 个助动词与情态动词、冠词、感叹词、5 个语法术语、星期与月份、时间与方式副词。由 `scripts/build_typo_svgs.py` 生成 800×600 原创 SVG（`site/images/words/<wordId>.svg`），沿用纸面底色、深海军蓝 + 青绿 + 陶土色系，与写实图版统一。清单：`data/typo-words.json`。
- 映射：`scripts/build_manifest.py` 合并样板 + 全量拼版 + 版式图解 → `data/image-manifest.json`（`ready = 1,842`，`stage = full`）→ `scripts/build_data.py` 合并入 `site/data/words.json`。
- 前端：所有词条均有 4:3 影像；图片懒加载、失败自动回退占位；详情页图注区分「MiniMax H3 生成 · 4K 拼版切图」与「原创版式图解 · SVG」。
- 版权：全部影像与图解为项目原创生成素材，仅作辅助记忆，不替代原书释义与辨析。

### 3.2 当前进度
- **1,842 / 1,842（100%）** 已就绪：`site/images/words/` 共 1,604 张 `.webp` + 238 张 `.svg`。
- 质检：98 张写实拼版全部经预览核对；版式图解按类别抽样渲染核对（`audit/previews/typo-*.jpg`）。

---

## 4. 目录结构

```
site/                     ← 部署目录（纯静态）
  index.html  styles.css  sw.js  manifest.webmanifest  .nojekyll
  js/app.js               ← 路由与全部视图 / 交互
  js/store.js             ← 学习记录（localStorage、迁移、导入导出）
  js/ui.js                ← 图标、媒体占位、发音等 UI 工具
  data/words.json         ← 1,842 词运行期数据（含影像映射）
  data/image-manifest.json
  images/words/*.webp|svg ← 全部词条影像（1,604 写实 WebP + 238 版式图解 SVG）
  icons/  assets/fonts/   ← PWA 图标、本地字体（Fraunces / Manrope / JetBrains Mono）
data/                     ← 源数据与生产清单（source-words / full-plan / full-sheets / typo-words / pilot-sheets / pilot-alts / image-manifest）
generated/sheets/         ← ImageGen 原始拼版（4K JPG）
scripts/                  ← 提取、构建、切图、图标、E2E 测试脚本
audit/                    ← 源书审计、测试报告、桌面与移动端截图
.github/workflows/deploy-pages.yml
```

---

## 5. 本地运行与测试

```bash
# 本地预览（任意静态服务器均可；Service Worker 需要 http/https）
npm run serve            # → http://127.0.0.1:4173/

# 数据与素材构建
python scripts/extract_source.py     # EPUB → data/source-words.json + audit/source-audit.json
python scripts/build_typo_svgs.py    # 238 个版式图解 SVG → site/images/words/*.svg
python scripts/build_manifest.py     # 合并全部影像 → data/image-manifest.json
python scripts/build_data.py         # source + manifest → site/data/words.json
node scripts/slice_sheets.mjs data/pilot-sheets.json   # 样板拼版 → site/images/words/*.webp（全量用 audit/tmp-slice.json 分批切图）
node scripts/make_icons.mjs          # PWA 图标

# 端到端测试（需先启动本地服务；使用本机 Chrome headless，路径见脚本内 executablePath）
npm run test:smoke       # 首页 / 图谱 / 搜索 / 详情 / 词库 / 进度
npm run test:flows       # 学习模式三模式、复习中心、进度、导出导入、重置、安装弹层
npm run test:mobile      # 390×844 iPhone 视口：布局、2 列、触控尺寸、安全区、tabbar
npm run test:pwa         # Manifest、SW、预缓存、离线刷新与离线学习
npm run test:pager      # 宽屏分页竖向栏位置、上下页/页码点击、滚动固定、1440/1439/1366/390 断点
npm run test:migration   # 旧版记录键兼容迁移、无 localStorage 降级
```

最近一次测试结果见 `audit/TEST-REPORT.md`（全流程 70 项 + 移动 38 项 + PWA 26 项 + 迁移 11 项 + 分页栏 23 项 + 冒烟全部通过）。

---

## 6. 部署到 GitHub Pages

1. 推送仓库到 GitHub，默认分支为 `main`。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**（本仓库已配置为 `build_type: workflow`）。
3. 推送到 `main` 或手动运行 `Deploy Visual Vocabulary Atlas to GitHub Pages` 工作流，即发布 `site/` 目录。
4. 站点所有资源、路由、Manifest、Service Worker 均使用相对路径（`./`），可直接在 `https://<user>.github.io/<repo>/` 子路径下运行，无需改配置。

> 本地验收后请将 `site/sw.js` 的 `VERSION` 加一（当前 `vva-v1.2.0-rail`），确保已安装客户端更新缓存。

---

## 7. 已知边界

- 抽象语法功能词（代词、介词、连词、助动词、冠词、数词、星期月份、时间副词等 238 词）采用原创版式图解而非写实摄影，这是为保证「图文相符」而做的刻意区分；其余 1,604 词均为写实摄影。
- 写实拼版由模型一次生成 16 格，个别抽象词以生活场景隐喻呈现；全部 98 张拼版已逐格预览核对，未发现明显错配，如后续发现单格不符可单独重生成该拼版。
- 原书无例句与中文翻译，界面如实说明，不补充伪造内容。
- 发音依赖浏览器 / 系统自带英文语音（Web Speech API），无可用语音时给出提示。
- 学习算法为轻量自评 + 优先级队列（不认识优先、最近学习升序），非 SM-2 间隔重复系统。
- 首次安装 Service Worker 仅预缓存前 160 张图以控制安装体积，其余图片在浏览时按需缓存（cache-first），离线可访问已浏览内容。
