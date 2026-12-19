import { Store, STATUS } from './store.js';
import {
  esc, icon, pad, posLabel, firstSense, shortMeaning, media, statusMark, groupNotes,
  speakWord, playFeedbackTone, shuffle, formatDate,
} from './ui.js';

/* ==========================================================================
   State & boot
   ========================================================================== */
const store = new Store();
let WORDS = [];
let BY_ID = new Map();
let UNITS = [];
let META = {};
let ROUTE = { name: 'home' };

const PAGE_SIZE = 20;
const LIB_PAGE_SIZE = 40;
const LIB_POS = ['n.', 'v.', 'adj.', 'adv.', 'pron.', 'num.', 'prep.', 'conj.', 'v. aux.', 'int.', 'art.'];
const REVIEW_TABS = [
  { id: 'pending', label: '待复习' }, { id: 'new', label: '未学习' }, { id: 'learning', label: '学习中' },
  { id: 'mastered', label: '已掌握' }, { id: 'favorites', label: '收藏' }, { id: 'recent', label: '最近学习' },
];
const STUDY_MODES = {
  visual: { letter: 'A', title: '看图忆词', en: 'Visual Learning', desc: '先观察写实影像，尝试回忆英文单词，再翻开音标、释义与记忆提示。' },
  'en-zh': { letter: 'B', title: '英译中', en: 'English → Chinese', desc: '只看英文单词与音标，回忆中文释义，适合快速自测与查漏补缺。' },
  image: { letter: 'C', title: '图像识别', en: 'Image Recognition', desc: '隐藏单词，只留图片与字母格，尝试说出或拼出对应的英文单词。' },
};

const ui = {
  atlas: { unit: 1, page: 1, q: '', filter: 'all' },
  lib: { q: '', unit: 'all', pos: 'all', status: 'all', letter: 'all', fav: false, page: 1 },
  review: { tab: 'pending', limit: 40 },
  study: { mode: 'visual', scope: 'sequential', unit: 1, count: 10, session: null, result: null },
  detailBack: null,
  detailDictation: { id: null, typed: '', checked: false, ok: false },
  autoSpeakId: null,
  deferredInstall: null,
  searchTimer: null,
  composing: false,
  lastFocusId: null,
  libLetters: null,
};

const $ = (sel, root = document) => root.querySelector(sel);
const app = () => $('#app');
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const wordsOfUnit = (unit) => WORDS.filter((w) => w.unit === unit);
const pageOfWord = (w) => Math.ceil(w.unitIndex / PAGE_SIZE);
const currentHash = () => location.hash || '#/';
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

async function boot() {
  try {
    const res = await fetch('./data/words.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    WORDS = data.words;
    META = data.meta;
    UNITS = data.units;
    BY_ID = new Map(WORDS.map((w) => [w.id, w]));
    store.init(WORDS);
    buildLibLetters();
    applyRoute(true);
    renderShell();
    render({ scroll: false });
    setupPwa();
    setupGlobalEvents();
    setInterval(updateOfflineBar, 30000);
  } catch (err) {
    console.error('[VVA] boot failed', err);
    app().innerHTML = `<div class="boot-error"><h2>图谱暂时无法展开</h2><p>未能载入词汇数据（${esc(err.message || '网络错误')}）。请检查网络后重试；已安装的应用可尝试重新打开。</p><button class="btn" data-action="reload">重新载入</button></div>`;
    $('#tabbar').innerHTML = '';
  }
}

/* ==========================================================================
   Routing
   ========================================================================== */
function applyRoute(initial = false) {
  const raw = (location.hash || '#/').replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const seg = pathPart.split('/').filter(Boolean);
  const p = new URLSearchParams(queryPart);
  const prev = ROUTE.name;
  const name = seg[0] || 'home';
  let route = { name };
  if (name === 'word' && seg[1] && BY_ID.has(seg[1])) {
    route = { name: 'word', id: seg[1] };
  } else if (name === 'atlas') {
    const u = parseInt(p.get('unit'), 10);
    ui.atlas.unit = Number.isFinite(u) ? clamp(u, 1, 32) : 1;
    const pg = parseInt(p.get('page'), 10);
    ui.atlas.page = Number.isFinite(pg) ? Math.max(1, pg) : 1;
    ui.atlas.q = p.get('q') || '';
    const f = p.get('filter');
    ui.atlas.filter = ['all', 'mastered', 'unmastered', 'fav'].includes(f) ? f : 'all';
    route = { name: 'atlas' };
  } else if (name === 'library') {
    route = { name: 'library' };
  } else if (name === 'study') {
    route = { name: 'study' };
  } else if (name === 'review') {
    const tab = p.get('tab');
    if (REVIEW_TABS.some((t) => t.id === tab)) ui.review.tab = tab;
    route = { name: 'review' };
  } else if (name === 'progress') {
    route = { name: 'progress' };
  } else {
    route = { name: 'home' };
  }
  if (name !== 'study' && prev === 'study' && !initial) {
    ui.study.session = null;
    ui.study.result = null;
  }
  if (name !== 'study' && route.name !== 'study') {
    // Leaving study (including from an unknown hash) abandons the in-memory session.
    if (prev === 'study') { ui.study.session = null; ui.study.result = null; }
  }
  ROUTE = route;
  return route;
}

function onRouteChange() {
  applyRoute(false);
  closeModal();
  renderShell();
  render({ scroll: true });
}

function navigate(hash) {
  if (currentHash() === hash) { onRouteChange(); return; }
  location.hash = hash;
}

function syncAtlasUrl() {
  const s = ui.atlas;
  const p = new URLSearchParams();
  p.set('unit', s.unit);
  p.set('page', s.page);
  if (s.q.trim()) p.set('q', s.q.trim());
  if (s.filter !== 'all') p.set('filter', s.filter);
  history.replaceState(null, '', `#/atlas?${p.toString()}`);
}

/* ==========================================================================
   Shell
   ========================================================================== */
function renderShell() {
  const stats = store.stats();
  const active = ROUTE.name === 'word' ? 'atlas' : ROUTE.name;
  const navItems = [
    ['home', '首页', '#/'], ['atlas', 'Visual Atlas', '#/atlas'], ['library', 'Word Library', '#/library'],
    ['study', 'Study Mode', '#/study'], ['review', 'Review', '#/review'], ['progress', 'My Progress', '#/progress'],
  ];
  $('#topbar').innerHTML = `<div class="topbar-inner">
    <a class="brand" href="#/" aria-label="Visual Vocabulary Atlas 首页">
      <span class="brand-mark">V</span>
      <span class="brand-text"><span class="brand-name">Visual Vocabulary Atlas</span><span class="brand-sub">新东方初中英语 · 视觉词汇图谱</span></span>
    </a>
    <nav class="topnav" aria-label="主导航">
      ${navItems.map(([id, label, href]) => `<a href="${href}" class="${active === id ? 'is-active' : ''}" ${active === id ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>
    <div class="topbar-right">
      <span class="top-pill" title="今日已学习的不重复词数">今日学习 <b>${pad(stats.today)}</b></span>
      <button class="icon-btn" data-action="install" title="安装到主屏幕" aria-label="安装到主屏幕">${icon('install')}</button>
    </div>
  </div>`;

  const tabs = [
    ['atlas', '图谱', '#/atlas', 'atlas'], ['library', '词库', '#/library', 'library'], ['study', '学习', '#/study', 'study'],
    ['review', '复习', '#/review', 'review'], ['progress', '进度', '#/progress', 'progress'],
  ];
  $('#tabbar').innerHTML = tabs.map(([id, label, href, ic]) => `<a class="tab-item ${active === id ? 'is-active' : ''}" href="${href}" ${active === id ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></a>`).join('');
}

function render(opts = {}) {
  const scroll = opts.scroll !== false;
  const name = ROUTE.name;
  let html = '';
  if (name === 'home') html = viewHome();
  else if (name === 'atlas') html = viewAtlas();
  else if (name === 'word') html = viewWord(ROUTE.id);
  else if (name === 'library') html = viewLibrary();
  else if (name === 'study') html = viewStudy();
  else if (name === 'review') html = viewReview();
  else if (name === 'progress') html = viewProgress();
  app().innerHTML = html;
  const titles = {
    home: 'Visual Vocabulary Atlas · 新东方初中英语视觉词汇图谱', atlas: 'Visual Atlas · Visual Vocabulary Atlas',
    library: 'Word Library · Visual Vocabulary Atlas', study: 'Study Mode · Visual Vocabulary Atlas',
    review: 'Review · Visual Vocabulary Atlas', progress: 'My Progress · Visual Vocabulary Atlas',
  };
  document.title = name === 'word' && BY_ID.get(ROUTE.id) ? `${BY_ID.get(ROUTE.id).headword} · Visual Vocabulary Atlas` : (titles[name] || titles.home);
  if (scroll) window.scrollTo({ top: 0, behavior: 'auto' });

  // Auto-pronounce the word after paging to it via the adjacent-word nav.
  if (name === 'word' && ui.autoSpeakId) {
    const speakId = ui.autoSpeakId;
    ui.autoSpeakId = null;
    if (speakId === ROUTE.id) {
      const w = BY_ID.get(speakId);
      if (w) setTimeout(() => speakWord(w.headword, store.state.settings.rate), 180);
    }
  }
}

function rerender() {
  renderShell();
  render({ scroll: false });
}

/* ==========================================================================
   Home
   ========================================================================== */
function dayOfYear(d = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - start) / 86400000);
}

function viewHome() {
  const stats = store.stats();
  const ready = WORDS.filter((w) => w.image);
  const heroIds = ['u01-003', 'u21-029', 'u13-014', 'u18-044'];
  const heroWords = heroIds.map((id) => BY_ID.get(id)).filter((w) => w && w.image);
  for (const w of ready) { if (heroWords.length >= 4) break; if (!heroWords.includes(w)) heroWords.push(w); }
  const featured = ready.length ? ready[dayOfYear() % ready.length] : null;
  const feat = featured ? firstSense(featured) : null;
  const total = META.total || WORDS.length;
  const remaining = Math.max(0, total - (META.imageReady || 0));
  const pct = stats.percent;

  return `<div class="page home">
    <div class="wrap">
      <section class="home-hero">
        <div class="hero-copy">
          <div class="hero-eyebrow kicker">New Oriental · Junior English · ${total.toLocaleString('en-US')} Words</div>
          <h1 class="hero-title"><span>One Word.</span><span>One Image.</span><span class="accent">One Memory.</span></h1>
          <p class="hero-zh">新东方初中英语 · 视觉词汇图谱</p>
          <p class="hero-desc">让每个单词与一张直观影像建立联系。用视觉记忆、语义理解与重复复习，把 32 个 Word List 里的 ${total.toLocaleString('en-US')} 个词，变成看得见、记得住的知识图谱。</p>
          <div class="hero-cta">
            <a class="btn btn-lg" href="#/atlas">打开视觉图谱 ${icon('right')}</a>
            <a class="btn btn-outline btn-lg" href="#/study">开始学习</a>
          </div>
          <div class="hero-note">
            <span>原书词条 100% 保留</span><span>32 个 Word List</span><span>离线 PWA</span>
          </div>
        </div>
        <div class="hero-mosaic">
          <div class="hero-mosaic-head"><span>Visual Word Atlas · Sample Plates</span><span>4:3</span></div>
          <div class="hero-grid">
            ${heroWords.map((w) => `<a class="hero-plate" href="#/word/${w.id}" data-word-link data-from="home">
              ${media(w, { eager: true })}
              <span class="hero-plate-cap"><b>${esc(w.headword)}</b><span>${esc(firstSense(w).meaning.slice(0, 12))}</span></span>
            </a>`).join('')}
          </div>
          <div class="hero-mosaic-foot"><span>MINIMAX H3 + ORIGINAL DIAGRAMS</span><span>${META.imageReady || 0} / ${total} 影像就绪</span></div>
        </div>
      </section>

      <section class="stats-strip" aria-label="学习概览">
        <div class="stat-cell"><div class="stat-num">${total.toLocaleString('en-US')}</div><div class="stat-label"><b>总词汇</b> Total Words</div></div>
        <div class="stat-cell"><div class="stat-num">${stats.studied}</div><div class="stat-label"><b>已学习</b> Studied</div></div>
        <div class="stat-cell"><div class="stat-num">${stats.mastered}</div><div class="stat-label"><b>已掌握</b> Mastered</div></div>
        <div class="stat-cell"><div class="stat-num">${stats.today}</div><div class="stat-label"><b>今日学习</b> Today</div></div>
      </section>
      <div class="progress-line">
        <span class="progress-line-label">全库掌握进度 <b>${pct}%</b></span>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="全库掌握进度"><span style="width:${pct}%"></span></div>
        <span class="progress-line-meta">${stats.mastered} / ${total} mastered · ${stats.studied} studied</span>
      </div>

      <div class="section-rule"><h2>图谱目录</h2><span class="kicker">Contents</span></div>
      <section class="entry-grid">
        <a class="entry-card feature" href="#/atlas">
          <div class="entry-kicker"><span class="num">01</span><span>Visual Atlas</span></div>
          <h3>视觉词汇图谱</h3>
          <p>按原书 Word List 1–32 的顺序编排，一张 4:3 写实图版对应一个词条。支持分页、单元跳转、搜索与掌握筛选。</p>
          <div class="entry-thumbs">${heroWords.slice(0, 4).map((w) => media(w)).join('')}</div>
          <div class="entry-foot"><span>32 Units · ${total} Plates · 5 / 3 / 2 列自适应</span>${icon('right')}</div>
        </a>
        <a class="entry-card" href="#/library">
          <div class="entry-kicker"><span class="num">02</span><span>Word Library</span></div>
          <h3>完整词库</h3>
          <p>传统文字词库：A–Z、单元、词性、学习状态与收藏筛选，英文和中文释义都能搜。</p>
          <div class="entry-foot"><span>A–Z · UNIT · POS · STATUS</span>${icon('right')}</div>
        </a>
        <a class="entry-card" href="#/study">
          <div class="entry-kicker"><span class="num">03</span><span>Study Mode</span></div>
          <h3>学习模式</h3>
          <p>看图忆词、英译中、图像识别三种轻量练习，支持顺序、随机与指定单元。</p>
          <div class="entry-foot"><span>VISUAL · EN→ZH · RECOGNITION</span>${icon('right')}</div>
        </a>
        <a class="entry-card" href="#/review">
          <div class="entry-kicker"><span class="num">04</span><span>Review</span></div>
          <h3>复习中心</h3>
          <p>按未学习、学习中、已掌握、收藏与最近学习归类，优先安排标记为不认识的词。</p>
          <div class="entry-foot"><span>${store.pendingList().length} 个词待复习</span>${icon('right')}</div>
        </a>
        <a class="entry-card" href="#/progress">
          <div class="entry-kicker"><span class="num">05</span><span>My Progress</span></div>
          <h3>学习进度</h3>
          <p>每日学习记录、32 个单元进度、掌握分布，以及本地数据的导出与恢复。</p>
          <div class="entry-foot"><span>14 天记录 · 本地保存 · 可导出</span>${icon('right')}</div>
        </a>
      </section>

      ${featured ? `<div class="section-rule"><h2>今日一图</h2><span class="kicker">Today's Plate</span></div>
      <section class="today-card">
        ${media(featured, { eager: true })}
        <div class="today-body">
          <span class="kicker">Word of the Day · ${esc(featured.unitTitle)}</span>
          <div class="today-word">${esc(featured.headword)}</div>
          <div class="today-phon">${esc(featured.phonetics.join(' · ') || '—')} · ${esc(posLabel(featured))}</div>
          <p class="today-meaning">${esc(feat.meaning)}</p>
          <div class="today-actions">
            <a class="btn btn-mint" href="#/word/${featured.id}" data-word-link data-from="home">查看词条 ${icon('right')}</a>
            <button class="btn btn-outline" style="color:#fff;border-color:rgba(217,236,230,.4);background:transparent" data-action="speak" data-word="${esc(featured.headword)}">${icon('volume')} 美式发音</button>
          </div>
        </div>
      </section>` : ''}

      <footer class="home-footer">
        <div><b>Visual Vocabulary Atlas</b><br>新东方初中英语词汇 · 视觉词汇图谱 PWA</div>
        <div>词汇与知识内容严格来自原书 EPUB，未增删、未改写。<br>影像为原创辅助记忆素材：写实摄影 + 版式图解，${META.imageReady || 0} / ${total} 词已配图${remaining ? `，其余 ${remaining} 词正在分批制作` : ''}。</div>
      </footer>
    </div>
  </div>`;
}

/* ==========================================================================
   Atlas
   ========================================================================== */
function atlasFiltered() {
  const s = ui.atlas;
  const q = s.q.trim().toLowerCase();
  const base = q ? WORDS.filter((w) => w.search.includes(q)) : wordsOfUnit(s.unit);
  const counts = {
    all: base.length,
    mastered: base.filter((w) => store.isMastered(w.id)).length,
    unmastered: base.filter((w) => !store.isMastered(w.id)).length,
    fav: base.filter((w) => store.isFavorite(w.id)).length,
  };
  let list = base;
  if (s.filter === 'mastered') list = base.filter((w) => store.isMastered(w.id));
  else if (s.filter === 'unmastered') list = base.filter((w) => !store.isMastered(w.id));
  else if (s.filter === 'fav') list = base.filter((w) => store.isFavorite(w.id));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  s.page = clamp(s.page, 1, pages);
  const items = list.slice((s.page - 1) * PAGE_SIZE, s.page * PAGE_SIZE);
  return { base, list, counts, pages, items, q };
}

function viewAtlas() {
  const s = ui.atlas;
  const { list, counts, pages, items, q } = atlasFiltered();
  const unit = UNITS.find((u) => u.unit === s.unit) || UNITS[0];
  const us = store.unitStats(s.unit);
  const searching = Boolean(q);
  const bandTitle = searching
    ? `SEARCH <span class="sep">|</span> VISUAL WORD ATLAS`
    : `UNIT ${pad(s.unit)} <span class="sep">|</span> WORDLIST VISUAL ATLAS`;
  const pageLabel = `PAGE ${pad(s.page)} / ${pad(pages)}`;
  const filterDefs = [['all', '全部'], ['mastered', '已掌握'], ['unmastered', '未掌握'], ['fav', '收藏']];

  const cards = items.map((w) => {
    const len = w.headword.length;
    const cls = len > 16 ? 'is-xlong' : (len > 11 ? 'is-long' : '');
    return `<a class="word-card" href="#/word/${w.id}" data-word-link data-from="atlas" aria-label="${esc(w.headword)}，${esc(shortMeaning(w, 30))}">
      ${media(w)}
      <span class="card-no">${pad(w.unitIndex, 2)}</span>
      ${statusMark(w, store.rec(w.id))}
      <span class="card-word ${cls}">${esc(w.headword)}</span>
    </a>`;
  }).join('');

  let pager = '';
  if (pages > 1) {
    const nums = [];
    for (let i = 1; i <= pages; i++) {
      if (pages <= 7 || i === 1 || i === pages || Math.abs(i - s.page) <= 1) nums.push(i);
      else if (nums[nums.length - 1] !== '…') nums.push('…');
    }
    pager = `<nav class="pager" aria-label="分页">
      <button type="button" data-action="atlas-page" data-page="${s.page - 1}" ${s.page <= 1 ? 'disabled' : ''} aria-label="上一页">${icon('left')}</button>
      ${nums.map((n) => n === '…' ? '<span class="pg-text">…</span>' : `<button type="button" data-action="atlas-page" data-page="${n}" class="${n === s.page ? 'is-active' : ''}" aria-current="${n === s.page ? 'page' : 'false'}">${pad(n)}</button>`).join('')}
      <button type="button" data-action="atlas-page" data-page="${s.page + 1}" ${s.page >= pages ? 'disabled' : ''} aria-label="下一页">${icon('right')}</button>
    </nav>`;
  }

  const unitSub = searching
    ? `全库 1,842 词中匹配 <b>${list.length}</b> 个${s.filter !== 'all' ? `（筛选后）` : ''}`
    : `原书 <b>${esc(unit.title)}</b> · 共 <b>${unit.count}</b> 个词条${META.examplesInSource === 0 ? ' · 原书未收录例句' : ''}`;

  return `<div class="page atlas">
    <div class="atlas-band"><div class="wrap atlas-band-inner">
      <div class="atlas-band-title">${bandTitle}</div>
      <div class="atlas-band-page">${pageLabel}</div>
    </div></div>
    <div class="wrap">
      <div class="atlas-head">
        <div>
          <div class="atlas-unit-kicker">${searching ? 'ALL UNITS · SEARCH RESULTS' : `UNIT ${pad(s.unit)} · 原书章节顺序`}</div>
          <h1 class="atlas-unit-title">${searching ? `搜索 “${esc(s.q.trim())}”` : esc(unit.title)}</h1>
          <div class="atlas-unit-sub">${unitSub}</div>
        </div>
        <div class="atlas-unit-side">
          <div class="unit-progress-mini">
            <div class="row"><span>本单元掌握进度</span><b>${us.mastered} / ${us.total}</b></div>
            <div class="bar"><span style="width:${us.percent}%"></span></div>
          </div>
          <button type="button" class="unit-switch" data-action="open-units">${icon('layers')} 单元目录 ${icon('down')}</button>
        </div>
      </div>

      <div class="atlas-controls">
        <div class="search-box">
          ${icon('search')}
          <input id="atlas-search" type="search" placeholder="搜索英文单词或中文释义…" value="${esc(s.q)}" autocomplete="off" enterkeyhint="search" aria-label="搜索单词">
          ${s.q ? `<button type="button" class="search-clear" data-action="atlas-clear-q" aria-label="清除搜索">${icon('close')}</button>` : ''}
        </div>
        <div class="chips" role="group" aria-label="掌握状态筛选">
          ${filterDefs.map(([id, label]) => `<button type="button" class="chip ${s.filter === id ? 'is-active' : ''} ${id === 'fav' ? 'is-fav' : ''}" data-action="atlas-filter" data-filter="${id}">${label}<span class="n">${counts[id]}</span></button>`).join('')}
        </div>
        <span class="atlas-count">${searching ? `全库匹配 ${list.length} 词` : `UNIT ${pad(s.unit)} · ${list.length} / ${unit.count} 词`}</span>
      </div>

      ${items.length ? `<div class="word-grid">${cards}</div>${pager}` : `<div class="empty-state">
        <div class="empty-mark">${icon(searching ? 'search' : 'atlas')}</div>
        <h3>${searching ? '没有找到匹配的词条' : '这个筛选下还没有词'}</h3>
        <p>${searching ? '试试只输入英文词根或中文释义中的关键词；也可以清除搜索回到当前单元。' : '换一个筛选条件，或打开单元目录继续浏览其他 Word List。'}</p>
        <button type="button" class="btn btn-outline btn-sm" data-action="${searching ? 'atlas-clear-q' : 'atlas-filter'}" data-filter="all">${searching ? '清除搜索' : '查看全部词条'}</button>
      </div>`}

      ${!searching ? `<div class="unit-nav">
        ${s.unit > 1 ? `<a href="#/atlas?unit=${s.unit - 1}&page=1">${icon('left')} UNIT ${pad(s.unit - 1)} · Word List ${s.unit - 1}</a>` : '<span></span>'}
        ${s.unit < UNITS.length ? `<a href="#/atlas?unit=${s.unit + 1}&page=1">UNIT ${pad(s.unit + 1)} · Word List ${s.unit + 1} ${icon('right')}</a>` : '<span></span>'}
      </div>` : `<div class="unit-nav"><a href="#/atlas?unit=${s.unit}&page=1">${icon('left')} 返回 UNIT ${pad(s.unit)} · Word List ${s.unit}</a><span></span></div>`}
    </div>
  </div>`;
}

function openUnitsModal() {
  const cells = UNITS.map((u) => {
    const st = store.unitStats(u.unit);
    return `<button type="button" class="unit-cell ${u.unit === ui.atlas.unit ? 'is-active' : ''}" data-action="select-unit" data-unit="${u.unit}">
      <span class="uc-top"><b>UNIT ${pad(u.unit)}</b><span>${u.count} 词</span></span>
      <span class="uc-name">${esc(u.title)}</span>
      <span class="uc-bar"><i style="width:${st.percent}%"></i></span>
      <span class="uc-sub">${st.mastered} 掌握 · ${st.studied} 学习</span>
    </button>`;
  }).join('');
  openModal(`<div class="modal-head">
      <div><h2>单元目录</h2><p>按原书 Word List 1–32 顺序编排 · 共 ${META.total} 个词条</p></div>
      <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button>
    </div>
    <div class="modal-body"><div class="unit-grid">${cells}</div></div>`, 'modal');
}

/* ==========================================================================
   Word detail
   ========================================================================== */
function viewWord(id) {
  const w = BY_ID.get(id);
  if (!w) return `<div class="wrap"><div class="empty-state" style="margin-top:40px"><h3>未找到这个词条</h3><p>它可能不属于当前词库。</p><a class="btn btn-outline" href="#/atlas">返回图谱</a></div></div>`;
  const rec = store.rec(id);
  const status = store.status(id);
  const groups = groupNotes(w.notes);
  const unit = wordsOfUnit(w.unit);
  const prev = w.unitIndex > 1 ? unit[w.unitIndex - 2] : null;
  const next = w.unitIndex < unit.length ? unit[w.unitIndex] : null;
  const back = ui.detailBack && ui.detailBack.id === id ? ui.detailBack : { href: `#/atlas?unit=${w.unit}&page=${pageOfWord(w)}`, label: '返回图谱' };
  const statusText = status === 'mastered' ? '已掌握' : (status === 'learning' ? '学习中' : '未学习');
  const knownActive = rec && rec.confidence === 'know' && status !== 'mastered';
  const unknownActive = rec && rec.confidence === 'unknown' && status !== 'mastered';
  const masteredActive = status === 'mastered';
  const multiPhon = w.senses.filter((s) => s.phonetic).length > 1;

  return `<div class="page detail">
    <div class="detail-band"><div class="wrap detail-band-inner">
      <a class="detail-back" href="${back.href}">${icon('left')} ${esc(back.label)}</a>
      <div class="detail-band-meta">UNIT ${pad(w.unit)} · WORD ${pad(w.unitIndex, 3)} / ${pad(unit.length, 3)} &nbsp;·&nbsp; #${pad(w.index, 4)} / ${META.total}</div>
    </div></div>
    <div class="wrap">
      <div class="detail-layout">
        <aside class="detail-visual">
          ${media(w, { eager: true })}
          <div class="detail-caption">
            <div class="cap-left">PLATE ${pad(w.unitIndex, 3)} · 4:3<br>${w.image ? (w.image.file.endsWith('.svg') ? 'ORIGINAL EDITORIAL DIAGRAM' : 'ORIGINAL AI EDITORIAL IMAGE') : 'PLATE PLACEHOLDER'}</div>
            <div class="cap-right">${w.image ? (w.image.file.endsWith('.svg') ? '原创版式图解 · SVG' : 'MiniMax H3 生成 · 4K 拼版切图') : '影像制作中，当前为版式占位'}</div>
          </div>
          <div class="detail-visual-note">${w.image
            ? (w.image.file.endsWith('.svg')
              ? '本图为帮助理解词义而设计的原创版式图解（数词、代词、介词、连词、助动词、冠词、星期月份等），不替代原书释义、搭配与辨析；考试与阅读请以原书词义为准。'
              : '影像为帮助建立视觉联想的原创写实素材，不替代原书释义、搭配与辨析；考试与阅读请以原书词义为准。')
            : '这个词条的影像尚未制作完成。词汇释义、音标与全部原书知识已完整可用，影像就绪后会自动替换占位。'}</div>
        </aside>

        <div class="detail-main">
          <header class="detail-head">
            <div class="detail-title-row">
              <div class="detail-title-main">
                <div class="kicker"><span>WORD ${pad(w.index, 4)} / ${META.total}</span><span class="badge badge-source">原书词条</span><span class="badge ${masteredActive ? 'badge-navy' : ''}">${statusText}</span></div>
                <h1 class="detail-word">${esc(w.headword)}</h1>
                <div class="detail-phon">
                  <span>${esc(w.phonetics.join('  ·  ') || '原书未标音标')}</span>
                  ${(w.variants || []).map((v) => `<span class="variant">${esc(v)}</span>`).join('')}
                </div>
                <div class="detail-pos">${(w.posTags || []).map((t) => `<span class="badge">${esc(t)}</span>`).join('')}${w.letters ? '' : ''}</div>
              </div>
              <nav class="detail-pager" aria-label="相邻词条">
                ${prev ? `<a href="#/word/${prev.id}" data-word-link data-keep-back="1"><span class="pg-k">${icon('left')} 上一个 · ${pad(prev.unitIndex, 2)}</span><span class="pg-w">${esc(prev.headword)}</span></a>` : '<span></span>'}
                ${next ? `<a class="next" href="#/word/${next.id}" data-word-link data-keep-back="1"><span class="pg-k">下一个 · ${pad(next.unitIndex, 2)} ${icon('right')}</span><span class="pg-w">${esc(next.headword)}</span></a>` : '<span></span>'}
              </nav>
            </div>
            <div class="detail-actions">
              <button type="button" class="btn" data-action="speak" data-word="${esc(w.headword)}">${icon('volume')} 美式发音</button>
              <button type="button" class="icon-btn" data-action="speak" data-word="${esc(w.headword)}" title="再听一次" aria-label="再听一次发音">${icon('repeat')}</button>
              <button type="button" class="icon-btn ${rec?.favorite ? 'is-fav' : ''}" data-action="toggle-fav" data-id="${w.id}" title="${rec?.favorite ? '取消收藏' : '收藏单词'}" aria-label="${rec?.favorite ? '取消收藏' : '收藏单词'}" aria-pressed="${rec?.favorite ? 'true' : 'false'}">${icon('bookmark')}</button>
              <button type="button" class="btn ${masteredActive ? '' : 'btn-outline'}" data-action="toggle-mastered" data-id="${w.id}">${icon('check')} ${masteredActive ? '已掌握' : '标记为已掌握'}</button>
            </div>
            <div class="assess-row">
              <span class="assess-label">学习记录</span>
              <button type="button" class="assess-btn is-known ${knownActive ? 'is-active' : ''}" data-action="assess" data-id="${w.id}" data-result="known" aria-pressed="${knownActive ? 'true' : 'false'}">${icon('check')} 认识</button>
              <button type="button" class="assess-btn is-unknown ${unknownActive ? 'is-active' : ''}" data-action="assess" data-id="${w.id}" data-result="unknown" aria-pressed="${unknownActive ? 'true' : 'false'}">${icon('close')} 不认识</button>
              <button type="button" class="assess-btn is-mastered ${masteredActive ? 'is-active' : ''}" data-action="assess" data-id="${w.id}" data-result="mastered" aria-pressed="${masteredActive ? 'true' : 'false'}">${icon('target')} 已掌握</button>
            </div>
            <div class="detail-history">学习 ${rec?.views || 0} 次 · 认识 ${rec?.correct || 0} 次 · 不认识 ${rec?.wrong || 0} 次${rec?.lastStudied ? ` · 最近学习 ${esc(formatDate(rec.lastStudied))}` : ' · 尚未开始学习'}</div>
            ${dictationBox(w)}
          </header>

          <section class="detail-section">
            <div class="section-head">
              <div><span class="kicker">Source Definition</span><h2>原书释义</h2></div>
              <span class="badge badge-source">原书内容 · 未改写</span>
            </div>
            <div class="sense-list">
              ${w.senses.map((s, i) => `<div class="sense-row">
                <span class="sense-pos ${s.pos ? '' : 'is-empty'}">${esc(s.pos || '—')}</span>
                <div class="sense-meaning">${w.senses.length > 1 ? `<span class="sense-num">${i + 1}.</span> ` : ''}${esc(s.meaning)}${multiPhon && s.phonetic ? `<span class="sense-phon">${esc(s.phonetic)}</span>` : ''}</div>
              </div>`).join('')}
            </div>
          </section>

          <section class="detail-section">
            <div class="section-head">
              <div><span class="kicker">From the Book</span><h2>词根 · 联想 · 搭配</h2></div>
              <span class="badge badge-source">原书知识 · ${w.notes.length} 条</span>
            </div>
            ${groups.length ? groups.map((g) => `<div class="note-group">
              <div class="note-group-head"><h3>${esc(g.title)}</h3><span>${esc(g.kicker)}</span></div>
              ${g.items.map((n) => `<div class="note-item ${n.type === 'comparison' ? 'is-term' : ''}">${esc(n.text)}</div>`).join('')}
            </div>`).join('') : `<p class="note-empty">原书在这个词条下没有附记忆法、搭配或辨析说明。你可以在学习模式中通过图片与例句感建立自己的记忆线索。</p>`}
          </section>

          <section class="detail-section">
            <div class="section-head">
              <div><span class="kicker">Examples</span><h2>例句</h2></div>
              <span class="badge">原书未收录</span>
            </div>
            <div class="example-empty">
              ${icon('info')}
              <div><b>原始资料未提供例句</b><span>已核对 EPUB 正文：本书为词根联想记忆便携版，词条仅含音标、词性、释义与记忆/搭配/辨析说明，没有例句及翻译。本页不伪造“原书例句”，保持原始资料边界清晰。</span></div>
            </div>
          </section>

        </div>
      </div>
    </div>
  </div>`;
}

/* ==========================================================================
   Word Library
   ========================================================================== */
function buildLibLetters() {
  const map = {};
  for (const w of WORDS) map[w.letter] = (map[w.letter] || 0) + 1;
  ui.libLetters = map;
}

function libraryFiltered() {
  const s = ui.lib;
  const q = s.q.trim().toLowerCase();
  let list = WORDS.filter((w) => {
    if (q && !w.search.includes(q)) return false;
    if (s.unit !== 'all' && w.unit !== Number(s.unit)) return false;
    if (s.pos !== 'all' && !(w.posTags || []).includes(s.pos)) return false;
    if (s.fav && !store.isFavorite(w.id)) return false;
    if (s.status === 'new' && store.isStudied(w.id)) return false;
    if (s.status === 'learning' && store.status(w.id) !== 'learning') return false;
    if (s.status === 'mastered' && store.status(w.id) !== 'mastered') return false;
    if (s.status === 'unknown' && !(store.rec(w.id)?.confidence === 'unknown' && store.status(w.id) !== 'mastered')) return false;
    return true;
  });
  // Letters reflect all active filters except the letter filter itself.
  const letterCounts = {};
  for (const w of list) letterCounts[w.letter] = (letterCounts[w.letter] || 0) + 1;
  if (s.letter !== 'all') list = list.filter((w) => w.letter === s.letter);
  list.sort((a, b) => a.headword.toLowerCase().localeCompare(b.headword.toLowerCase()) || a.index - b.index);
  const pages = Math.max(1, Math.ceil(list.length / LIB_PAGE_SIZE));
  s.page = clamp(s.page, 1, pages);
  const items = list.slice((s.page - 1) * LIB_PAGE_SIZE, s.page * LIB_PAGE_SIZE);
  return { list, items, pages, letterCounts };
}

function viewLibrary() {
  const s = ui.lib;
  const { list, items, pages, letterCounts } = libraryFiltered();
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), '#'];
  const hasFilters = s.q || s.unit !== 'all' || s.pos !== 'all' || s.status !== 'all' || s.letter !== 'all' || s.fav;
  const rows = items.map((w) => {
    const rec = store.rec(w.id);
    const mastered = store.isMastered(w.id);
    const fav = Boolean(rec?.favorite);
    return `<div class="lib-row">
      <span class="idx">${pad(w.index, 4)}</span>
      <a class="lib-thumb" href="#/word/${w.id}" data-word-link data-from="library" aria-hidden="true" tabindex="-1">${media(w)}</a>
      <a class="lib-word" href="#/word/${w.id}" data-word-link data-from="library"><b>${esc(w.headword)}</b><span>${esc(w.phonetics.join(' · ') || '—')}</span></a>
      <div class="lib-mean"><span class="pos-inline">${esc(posLabel(w))}</span>${esc(w.senses.map((x) => x.meaning).join('；'))}<span class="lib-meta-mobile">· UNIT ${pad(w.unit)}</span></div>
      <span class="lib-unit">UNIT ${pad(w.unit)}</span>
      <span class="lib-act"><button type="button" class="${fav ? 'is-on' : ''}" data-action="toggle-fav" data-id="${w.id}" title="${fav ? '取消收藏' : '收藏'}" aria-label="${fav ? '取消收藏' : '收藏'} ${esc(w.headword)}" aria-pressed="${fav ? 'true' : 'false'}">${icon('bookmark')}</button></span>
      <span class="lib-act"><button type="button" class="${mastered ? 'is-on' : ''}" data-action="toggle-mastered" data-id="${w.id}" title="${mastered ? '取消已掌握' : '标记已掌握'}" aria-label="${mastered ? '取消已掌握' : '标记已掌握'} ${esc(w.headword)}" aria-pressed="${mastered ? 'true' : 'false'}">${icon('check')}</button></span>
    </div>`;
  }).join('');

  let pager = '';
  if (pages > 1) {
    const nums = [];
    for (let i = 1; i <= pages; i++) {
      if (pages <= 7 || i === 1 || i === pages || Math.abs(i - s.page) <= 1) nums.push(i);
      else if (nums[nums.length - 1] !== '…') nums.push('…');
    }
    pager = `<nav class="pager" aria-label="词库分页">
      <button type="button" data-action="lib-page" data-page="${s.page - 1}" ${s.page <= 1 ? 'disabled' : ''} aria-label="上一页">${icon('left')}</button>
      ${nums.map((n) => n === '…' ? '<span class="pg-text">…</span>' : `<button type="button" data-action="lib-page" data-page="${n}" class="${n === s.page ? 'is-active' : ''}">${pad(n)}</button>`).join('')}
      <button type="button" data-action="lib-page" data-page="${s.page + 1}" ${s.page >= pages ? 'disabled' : ''} aria-label="下一页">${icon('right')}</button>
    </nav>`;
  }

  return `<div class="page library"><div class="wrap">
    <div class="page-head">
      <div><span class="kicker">Word Library · ${META.total} Entries</span><h1>完整词库</h1>
        <p class="lead">像查词典一样快速定位：按 A–Z、原书单元、词性、学习状态与收藏筛选，英文和中文释义都可以搜索。</p></div>
      <div class="page-head-side"><span class="badge badge-source">原书词条 · 未增删</span></div>
    </div>
    <div class="lib-controls">
      <div class="search-box">${icon('search')}<input id="lib-search" type="search" placeholder="搜索英文、中文释义或搭配…" value="${esc(s.q)}" autocomplete="off" enterkeyhint="search" aria-label="搜索词库">
        ${s.q ? `<button type="button" class="search-clear" data-action="lib-clear-q" aria-label="清除搜索">${icon('close')}</button>` : ''}</div>
      <div class="select-wrap"><select id="lib-unit" aria-label="按单元筛选"><option value="all">全部单元 · 32</option>${UNITS.map((u) => `<option value="${u.unit}" ${s.unit === String(u.unit) ? 'selected' : ''}>UNIT ${pad(u.unit)} · ${esc(u.title)} (${u.count})</option>`).join('')}</select></div>
      <div class="select-wrap"><select id="lib-pos" aria-label="按词性筛选"><option value="all">全部词性</option>${LIB_POS.map((p) => `<option value="${esc(p)}" ${s.pos === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
      <div class="select-wrap"><select id="lib-status" aria-label="按学习状态筛选">
        <option value="all" ${s.status === 'all' ? 'selected' : ''}>全部学习状态</option>
        <option value="new" ${s.status === 'new' ? 'selected' : ''}>未学习</option>
        <option value="learning" ${s.status === 'learning' ? 'selected' : ''}>学习中</option>
        <option value="mastered" ${s.status === 'mastered' ? 'selected' : ''}>已掌握</option>
        <option value="unknown" ${s.status === 'unknown' ? 'selected' : ''}>标记不认识</option>
      </select></div>
      <button type="button" class="chip is-fav ${s.fav ? 'is-active' : ''}" data-action="lib-toggle-fav" aria-pressed="${s.fav ? 'true' : 'false'}">${icon('bookmark')} 只看收藏</button>
    </div>
    <div class="alpha-bar" role="group" aria-label="按首字母筛选">
      <button type="button" class="${s.letter === 'all' ? 'is-active' : ''}" data-action="lib-letter" data-letter="all">全部</button>
      ${letters.map((L) => `<button type="button" class="${s.letter === L ? 'is-active' : ''}" data-action="lib-letter" data-letter="${L}" ${(!letterCounts[L] && s.letter !== L) ? 'disabled' : ''}>${L}</button>`).join('')}
    </div>
    <div class="lib-summary"><span>${hasFilters ? '筛选结果' : '全部词条'} · ${list.length} 个词 · 按 A–Z 排列</span><span>PAGE ${pad(s.page)} / ${pad(pages)}</span></div>
    ${items.length ? `<div class="lib-table">
      <div class="lib-row lib-head"><span>#</span><span>图版</span><span>单词 / 音标</span><span>词性 · 中文释义</span><span>单元</span><span>收藏</span><span>掌握</span></div>
      ${rows}
    </div>${pager}` : `<div class="empty-state"><div class="empty-mark">${icon('search')}</div><h3>没有符合条件的词条</h3><p>放宽一个筛选条件，或清除搜索关键词后再试。</p><button type="button" class="btn btn-outline btn-sm" data-action="lib-reset">重置全部筛选</button></div>`}
  </div></div>`;
}

/* ==========================================================================
   Study Mode
   ========================================================================== */
function studyPool(mode, scope, unit) {
  let pool = scope === 'unit' ? wordsOfUnit(Number(unit)) : [...WORDS];
  if (mode !== 'en-zh') pool = pool.filter((w) => w.image);
  if (scope === 'random') pool = shuffle(pool);
  return pool;
}

function startStudy() {
  const s = ui.study;
  let pool = studyPool(s.mode, s.scope, s.unit);
  const n = Math.min(Number(s.count) || 10, pool.length);
  if (!n) { showToast('当前范围内还没有可用于该模式的词条'); return; }
  const ids = pool.slice(0, n).map((w) => w.id);
  s.session = { mode: s.mode, scope: s.scope, ids, idx: 0, revealed: false, typed: '', answers: [], from: 'study', unit: s.unit };
  s.result = null;
  store.addSession();
  if (ROUTE.name !== 'study') navigate('#/study'); else render({ scroll: true });
}

function startReviewSession(tab) {
  const list = store.listByStatus(tab);
  if (!list.length) return;
  const mode = list.every((w) => w.image) ? 'visual' : 'en-zh';
  const ids = list.slice(0, Math.min(20, list.length)).map((w) => w.id);
  ui.study.session = { mode, scope: 'review', ids, idx: 0, revealed: false, typed: '', answers: [], from: 'review' };
  ui.study.result = null;
  store.addSession();
  navigate('#/study');
}

function viewStudy() {
  if (ui.study.session) return viewSession();
  if (ui.study.result) return viewSummary();
  return viewStudySetup();
}

function viewStudySetup() {
  const s = ui.study;
  const readyCount = WORDS.filter((w) => w.image).length;
  const pool = studyPool(s.mode, s.scope, s.unit);
  const n = Math.min(Number(s.count) || 10, pool.length);
  const needsImage = s.mode !== 'en-zh';
  const unitObj = UNITS.find((u) => u.unit === Number(s.unit));
  let hint = '';
  if (needsImage) {
    hint = `当前模式只从已有影像的词中抽题：全库影像就绪 <b>${readyCount} / ${META.total}</b>${s.scope === 'unit' ? `，Word List ${s.unit} 中有影像 <b>${pool.length}</b> 个` : ''}。${readyCount < META.total ? '其余词条影像制作完成后会自动加入。' : ''}`;
  } else {
    hint = `英译中模式可使用全部 <b>${META.total}</b> 个原书词条${s.scope === 'unit' ? `；Word List ${s.unit} 共 <b>${pool.length}</b> 个` : ''}。`;
  }
  const modes = Object.entries(STUDY_MODES).map(([id, m]) => {
    const sample = id === 'visual' || id === 'image' ? BY_ID.get('u10-002') : BY_ID.get('u20-018');
    let visual = '';
    if (id === 'visual') visual = `<div class="mv-plate">${media(sample)}</div><div class="mv-q">?</div>`;
    else if (id === 'en-zh') visual = `<span class="mv-word">${esc(sample.headword)}</span><span class="mv-arrow">→</span><span class="mv-zh">?</span>`;
    else visual = `<div class="mv-plate">${media(sample)}</div><div class="mv-slots"><span></span><span></span><span></span><span></span><span></span><span></span></div>`;
    return `<button type="button" class="mode-card ${s.mode === id ? 'is-active' : ''}" data-action="study-mode" data-mode="${id}" aria-pressed="${s.mode === id ? 'true' : 'false'}">
      <div class="mode-visual">${visual}</div>
      <div class="mode-body">
        <div class="mode-top"><span>Mode ${m.letter}</span><span class="mode-radio"></span></div>
        <h3>${m.title}</h3>
        <div class="mode-en">${m.en}</div>
        <p>${m.desc}</p>
      </div>
    </button>`;
  }).join('');

  return `<div class="page study"><div class="wrap">
    <div class="page-head">
      <div><span class="kicker">Study Mode · Lightweight Recall</span><h1>学习模式</h1>
        <p class="lead">不是考试系统，而是轻量、高效的词汇回忆练习。选一种方式，翻图或看词，先回忆，再自评。</p></div>
      <div class="page-head-side"><span class="badge badge-source">每次自评都会保存</span></div>
    </div>
    <div class="study-modes">${modes}</div>
    <div class="study-config">
      <div class="config-grid">
        <div class="config-block">
          <h4>学习范围</h4>
          <div class="seg" role="group" aria-label="学习范围">
            <button type="button" class="${s.scope === 'sequential' ? 'is-active' : ''}" data-action="study-scope" data-scope="sequential">顺序学习</button>
            <button type="button" class="${s.scope === 'random' ? 'is-active' : ''}" data-action="study-scope" data-scope="random">随机学习</button>
            <button type="button" class="${s.scope === 'unit' ? 'is-active' : ''}" data-action="study-scope" data-scope="unit">指定单元</button>
          </div>
          ${s.scope === 'unit' ? `<div class="config-unit"><div class="select-wrap"><select id="study-unit" aria-label="选择学习单元">${UNITS.map((u) => `<option value="${u.unit}" ${Number(s.unit) === u.unit ? 'selected' : ''}>UNIT ${pad(u.unit)} · ${esc(u.title)} (${u.count} 词)</option>`).join('')}</select></div></div>` : ''}
        </div>
        <div class="config-block">
          <h4>每组数量</h4>
          <div class="seg" role="group" aria-label="每组数量">
            ${[10, 20, 30].map((c) => `<button type="button" class="${Number(s.count) === c ? 'is-active' : ''}" data-action="study-count" data-count="${c}">${c} 词</button>`).join('')}
          </div>
        </div>
        <div class="config-block">
          <h4>本组预览</h4>
          <p class="study-note">${s.scope === 'unit' ? `范围：<b>Word List ${s.unit}</b>（${esc(unitObj?.title || '')}）` : s.scope === 'random' ? '范围：<b>全库随机打乱</b>' : '范围：<b>原书 Word List 1 → 32 顺序</b>'}<br>可用词条 <b>${pool.length}</b> 个，本组将学习 <b>${n}</b> 个。</p>
        </div>
      </div>
      <div class="study-start">
        <div class="study-start-info">${hint}</div>
        <button type="button" class="btn btn-lg" data-action="study-start" ${n ? '' : 'disabled'}>开始学习 · ${n} 词 ${icon('right')}</button>
      </div>
    </div>
  </div></div>`;
}

function spellingSlots(word, revealed, typed) {
  const chars = [...word.headword];
  const norm = normalizeSpell(word.headword);
  return chars.map((ch, i) => {
    if (ch === ' ') return '<span class="space"></span>';
    if (/[a-zA-Z]/.test(ch)) {
      const isFirst = norm.indexOf(ch.toLowerCase()) === 0 && ![...chars.slice(0, i)].some((c) => /[a-zA-Z]/.test(c));
      if (revealed) return `<span class="given">${esc(ch.toLowerCase())}</span>`;
      if (isFirst) return `<span class="given">${esc(ch.toLowerCase())}</span>`;
      return '<span></span>';
    }
    return `<span class="given">${esc(ch)}</span>`;
  }).join('');
}

function normalizeSpell(s) {
  return String(s).toLowerCase().replace(/[^a-z]/g, '');
}

function spellAccepted(word, guess) {
  const g = normalizeSpell(guess);
  if (!g) return false;
  const candidates = [word.headword, ...(word.variants || [])]
    .flatMap((h) => h.replace(/[()]/g, '').split('/'))
    .map(normalizeSpell).filter(Boolean);
  return candidates.includes(g);
}

function dictationBox(w) {
  const d = ui.detailDictation;
  if (d.id !== w.id) {
    ui.detailDictation = { id: w.id, typed: '', checked: false, ok: false };
  }
  const st = ui.detailDictation;
  const hint = firstSense(w);
  const meaning = (hint.meaning || '').slice(0, 60);
  let feedback = '';
  if (st.checked) {
    feedback = st.ok
      ? `<div class="dict-feedback is-ok">${icon('check')} <b>拼写正确</b> — ${esc(w.headword)}</div>`
      : `<div class="dict-feedback is-no">${icon('close')} <b>拼写有误</b> · 正确拼写：<b>${esc(w.headword)}</b></div>`;
  }
  return `<div class="dictation" data-dict-word="${esc(w.headword)}">
    <div class="dictation-head">
      <span class="kicker">拼写默写 · DICTATION</span>
      <span class="dictation-tip">看中文，拼出英文</span>
    </div>
    <div class="dictation-prompt">${esc(meaning)}</div>
    <div class="dictation-row">
      <input id="detail-dictation-input" type="text" inputmode="latin" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="输入英文拼写后回车" aria-label="默写单词拼写" value="${esc(st.typed)}" ${st.checked ? 'data-checked="1"' : ''}>
      <button type="button" class="btn btn-sm" data-action="dictation-check" data-id="${w.id}">${icon('check')} 核对</button>
      ${st.checked ? `<button type="button" class="icon-btn" data-action="dictation-reset" data-id="${w.id}" title="再默写一次" aria-label="再默写一次">${icon('repeat')}</button>` : ''}
    </div>
    ${feedback}
  </div>`;
}

function viewSession() {
  const ses = ui.study.session;
  const w = BY_ID.get(ses.ids[ses.idx]);
  if (!w) { ui.study.session = null; return viewStudySetup(); }
  const m = STUDY_MODES[ses.mode];
  const total = ses.ids.length;
  const pct = Math.round(((ses.idx) / total) * 100);
  const first = firstSense(w);
  const mnemonic = w.notes.find((n) => n.type === 'mnemonic');
  const ready = Boolean(w.image);
  const typed = ses.typed || '';
  const feedback = ses.revealed ? (typed ? (spellAccepted(w, typed) ? 'ok' : 'no') : '') : (ses.checked ? (spellAccepted(w, typed) ? 'ok' : 'no') : '');

  let stage = '';
  if (ses.mode === 'visual') {
    stage = `<div class="study-prompt">观察图片 · 回忆对应的英文单词</div>
      <div class="study-media">${media(w, { eager: true })}</div>`;
  } else if (ses.mode === 'en-zh') {
    stage = `<div class="study-prompt">看到英文单词 · 回忆它的中文释义</div>
      <div class="study-textword"><div class="big">${esc(w.headword)}</div><div class="phon">${esc(w.phonetics.join(' · ') || '—')}</div></div>`;
  } else {
    stage = `<div class="study-prompt">看图拼出英文单词 · 首字母已给出</div>
      <div class="study-media">${media(w, { eager: true })}</div>
      <div class="slots" aria-label="字母格">${spellingSlots(w, ses.revealed, typed)}</div>
      ${!ses.revealed ? `<div class="study-spell"><input id="spell-input" type="text" inputmode="latin" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="输入拼写（可选）" value="${esc(typed)}" aria-label="输入你的拼写"><button type="button" class="btn btn-outline btn-sm" data-action="spell-check">核对</button></div>
      <div class="spell-feedback ${feedback === 'ok' ? 'ok' : feedback === 'no' ? 'no' : ''}" id="spell-feedback">${feedback === 'ok' ? '拼写正确，点击「显示答案」确认词义' : feedback === 'no' ? '还差一点，再检查一下拼写，或直接显示答案' : ''}</div>` : ''}`;
  }

  const reveal = ses.revealed ? `<div class="reveal-box">
      ${ses.mode !== 'en-zh' ? '' : `<div class="reveal-word"><div class="rw">${esc(w.headword)}</div><div class="rp">${esc(w.phonetics.join(' · ') || '—')}</div></div>`}
      ${ses.mode !== 'en-zh' ? `<div class="reveal-word"><div class="rp">${esc(w.phonetics.join(' · ') || '—')} · ${esc(posLabel(w))}</div></div>` : `<div style="text-align:center;margin-top:4px">${(w.posTags || []).map((t) => `<span class="badge">${esc(t)}</span>`).join(' ')}</div>`}
      <div class="reveal-senses">${w.senses.map((x) => `<div class="sense-row"><span class="sense-pos ${x.pos ? '' : 'is-empty'}">${esc(x.pos)}</span><div class="sense-meaning">${esc(x.meaning)}</div></div>`).join('')}</div>
      ${mnemonic ? `<div class="reveal-hook"><b>${esc(mnemonic.label || '记忆提示')} · 原书内容</b>${esc(mnemonic.text)}</div>` : ''}
      ${ses.mode === 'image' && typed ? `<div class="spell-feedback ${feedback === 'ok' ? 'ok' : 'no'}" style="margin-top:10px">${feedback === 'ok' ? '你的拼写正确：' : '你的拼写是「' + esc(typed) + '」，正确拼写：'}${esc(w.headword)}</div>` : ''}
    </div>` : '';

  return `<div class="page study"><div class="wrap"><div class="session">
    <div class="session-top">
      <button type="button" class="session-exit" data-action="study-exit">${icon('close')} 退出</button>
      <div class="session-mode">${m.letter} · ${m.en} · ${m.title}</div>
      <div class="session-count">${pad(ses.idx + 1, 2)} / ${pad(total, 2)}</div>
    </div>
    <div class="session-bar"><span style="width:${pct}%"></span></div>
    <div class="study-card">
      ${stage}
      ${reveal}
      <div class="study-actions">
        ${!ses.revealed
          ? `<button type="button" class="btn btn-lg btn-reveal" data-action="study-reveal">显示答案</button><div class="key-hint">SPACE · 显示答案</div>`
          : `<div class="assess-buttons">
              <button type="button" class="a-unknown" data-action="study-answer" data-result="unknown">不认识<small>1 · 重点复习</small></button>
              <button type="button" class="a-known" data-action="study-answer" data-result="known">认识<small>2 · 继续巩固</small></button>
              <button type="button" class="a-mastered" data-action="study-answer" data-result="mastered">已掌握<small>3 · 标记掌握</small></button>
            </div><div class="key-hint">1 不认识 · 2 认识 · 3 已掌握</div>`}
      </div>
    </div>
  </div></div></div>`;
}

function exitSession() {
  const from = ui.study.session?.from;
  ui.study.session = null;
  toast('已退出本组，已自评的词条进度已保存');
  if (from === 'review') { navigate(`#/review?tab=${ui.review.tab}`); return; }
  render({ scroll: true });
}

function answerStudy(result) {
  const ses = ui.study.session;
  if (!ses || !ses.revealed) return;
  const id = ses.ids[ses.idx];
  store.mark(id, result);
  ses.answers.push({ id, result });
  if (ses.idx + 1 < ses.ids.length) {
    ses.idx += 1; ses.revealed = false; ses.typed = ''; ses.checked = false;
    render({ scroll: true });
  } else {
    const unknown = ses.answers.filter((a) => a.result === 'unknown').map((a) => a.id);
    const known = ses.answers.filter((a) => a.result === 'known').length;
    const mastered = ses.answers.filter((a) => a.result === 'mastered').length;
    ui.study.result = { total: ses.answers.length, unknown, known, mastered, mode: ses.mode, from: ses.from, unit: ses.unit };
    ui.study.session = null;
    render({ scroll: true });
  }
}

function viewSummary() {
  const r = ui.study.result;
  const m = STUDY_MODES[r.mode];
  const missed = r.unknown.map((id) => BY_ID.get(id)).filter(Boolean);
  const strong = r.total ? Math.round(((r.total - r.unknown.length) / r.total) * 100) : 0;
  return `<div class="page study"><div class="wrap"><div class="session-summary">
    <div class="summary-mark">${icon('check')}</div>
    <span class="kicker">Session Complete · ${m.title}</span>
    <h1>本组完成</h1>
    <p class="sum-sub">已保存到本机学习记录 · ${new Date().toLocaleDateString('zh-CN')}</p>
    <div class="summary-stats">
      <div><b>${r.total}</b><span>本组词数</span></div>
      <div><b>${r.mastered}</b><span>新标记掌握</span></div>
      <div><b>${r.known}</b><span>认识</span></div>
      <div><b>${r.unknown.length}</b><span>不认识 · 优先复习</span></div>
    </div>
    <p class="sum-sub" style="margin-top:12px">一次回忆成功率（认识 + 已掌握）<b style="color:var(--teal-deep)"> ${strong}%</b></p>
    <div class="missed-box">
      <h3>${missed.length ? `需要再看一眼 · ${missed.length} 词` : '本组没有标记为不认识的词'}</h3>
      ${missed.length ? `<div class="missed-list">${missed.map((w) => `<a class="missed-item" href="#/word/${w.id}" data-word-link data-from="study">${media(w)}<div style="min-width:0"><b>${esc(w.headword)}</b><span>${esc(shortMeaning(w, 26))}</span></div></a>`).join('')}</div>` : `<p class="sum-sub">继续保持。可以挑战更大的一组，或去复习中心巩固已学词。</p>`}
    </div>
    <div class="summary-actions">
      <button type="button" class="btn" data-action="study-again">${r.from === 'review' ? '返回复习中心' : '再学一组'}</button>
      ${missed.length ? `<button type="button" class="btn btn-outline" data-action="study-review-missed">只复习不认识的词</button>` : ''}
      ${r.from === 'review' ? '' : `<a class="btn btn-outline" href="#/review?tab=pending">去复习中心</a>`}
    </div>
  </div></div></div>`;
}

/* ==========================================================================
   Review
   ========================================================================== */
const REVIEW_INTRO = {
  pending: '优先安排你标记为「不认识」的词，其次是仍在学习中的词；不认识的词排在前面，其余按最近学习时间由远到近。',
  new: '还没有开始学习的词。建议先看图忆词建立第一印象，再用英译中检查是否真正记住。',
  learning: '已经开始但尚未标记为「已掌握」的词。每次自评「认识 / 不认识」都会保留独立记录。',
  mastered: '已经标记为「已掌握」的词。可以定期回看，确认长期记忆仍然牢固。',
  favorites: '你收藏的重点词。收藏是独立状态，不会改变掌握程度。',
  recent: '按最近一次学习时间倒序排列，方便快速回到刚刚学过的内容。',
};
const REVIEW_CTA = { pending: '复习待复习词汇', new: '开始学习新词', learning: '继续学习', mastered: '复习已掌握', favorites: '复习收藏', recent: '复习最近学习' };

function statusOf(w) {
  const rec = store.rec(w.id);
  if (!rec || (rec.status === 'new' && !rec.lastStudied)) return { cls: 'rs-new', text: '未学习' };
  if (rec.status === 'mastered') return { cls: 'rs-mastered', text: '已掌握' };
  if (rec.confidence === 'unknown') return { cls: 'rs-unknown', text: '不认识 · 学习中' };
  return { cls: 'rs-learning', text: '学习中' };
}

function viewReview() {
  const tab = ui.review.tab;
  const list = store.listByStatus(tab);
  const counts = Object.fromEntries(REVIEW_TABS.map((t) => [t.id, store.listByStatus(t.id).length]));
  const shown = list.slice(0, ui.review.limit);
  const rows = shown.map((w) => {
    const st = statusOf(w);
    const fav = store.isFavorite(w.id);
    const mastered = store.isMastered(w.id);
    const rec = store.rec(w.id);
    return `<div class="review-row">
      <a class="lib-thumb" href="#/word/${w.id}" data-word-link data-from="review" aria-hidden="true" tabindex="-1">${media(w)}</a>
      <a class="rw" href="#/word/${w.id}" data-word-link data-from="review"><b>${esc(w.headword)}</b><span>${esc(w.phonetics.join(' · ') || '—')}</span></a>
      <div class="rm">${esc(shortMeaning(w, 64))}</div>
      <span class="ru">UNIT ${pad(w.unit)}${rec?.lastStudied ? ` · ${esc(formatDate(rec.lastStudied))}` : ''}</span>
      <span class="rs ${st.cls}">${st.text}</span>
      <span class="ract"><button type="button" class="${fav ? 'is-on' : ''}" data-action="toggle-fav" data-id="${w.id}" title="${fav ? '取消收藏' : '收藏'}" aria-label="${fav ? '取消收藏' : '收藏'} ${esc(w.headword)}" aria-pressed="${fav ? 'true' : 'false'}">${icon('bookmark')}</button></span>
      <span class="ract"><button type="button" class="${mastered ? 'is-on' : ''}" data-action="toggle-mastered" data-id="${w.id}" title="${mastered ? '取消已掌握' : '标记已掌握'}" aria-label="${mastered ? '取消已掌握' : '标记已掌握'} ${esc(w.headword)}" aria-pressed="${mastered ? 'true' : 'false'}">${icon('check')}</button></span>
    </div>`;
  }).join('');

  const emptyCopy = {
    pending: ['待复习队列是空的', '在详情页或学习模式里标记「不认识」或「学习中」的词，会自动出现在这里。'],
    new: ['所有词条都开始学习了', '很棒。去「待复习」或「学习中」继续巩固吧。'],
    learning: ['暂无学习中的词', '在学习模式里自评「认识 / 不认识」后，词条会进入学习中状态。'],
    mastered: ['还没有标记为已掌握的词', '在学习模式或词条详情页点击「已掌握」，它们会归档到这里。'],
    favorites: ['还没有收藏的词', '在词条卡片详情或词库列表点击书签图标，把重点词收进来。'],
    recent: ['还没有最近学习记录', '完成一组学习后，这里会按时间倒序显示你刚学过的词。'],
  }[tab];

  return `<div class="page review"><div class="wrap">
    <div class="page-head">
      <div><span class="kicker">Review Center · Spaced Priority</span><h1>复习中心</h1>
        <p class="lead">每个词都有独立的学习状态：未学习、学习中、已掌握，以及独立的收藏与「不认识」标记。</p></div>
      <div class="page-head-side"><span class="badge badge-source">${counts.pending} 词待复习</span></div>
    </div>
    <div class="review-tabs" role="tablist" aria-label="复习分类">
      ${REVIEW_TABS.map((t) => `<button type="button" role="tab" aria-selected="${tab === t.id ? 'true' : 'false'}" class="review-tab ${tab === t.id ? 'is-active' : ''}" data-action="review-tab" data-tab="${t.id}">${t.label}<span class="n">${counts[t.id]}</span></button>`).join('')}
    </div>
    <div class="review-head">
      <p>${REVIEW_INTRO[tab]} 当前共 <b>${list.length}</b> 个词${list.length > shown.length ? `，已显示前 ${shown.length} 个` : ''}。</p>
      <button type="button" class="btn" data-action="review-start" data-tab="${tab}" ${list.length ? '' : 'disabled'}>${icon('play')} ${REVIEW_CTA[tab]}${list.length ? ` · ${Math.min(20, list.length)} 词` : ''}</button>
    </div>
    ${list.length ? `<div class="review-list">${rows}</div>${list.length > shown.length ? `<div class="load-more"><button type="button" class="btn btn-outline" data-action="review-more">加载更多（还有 ${list.length - shown.length} 个）</button></div>` : ''}` : `<div class="empty-state"><div class="empty-mark">${icon('bookmark')}</div><h3>${emptyCopy[0]}</h3><p>${emptyCopy[1]}</p><a class="btn btn-outline btn-sm" href="#/study">去学习模式</a></div>`}
  </div></div>`;
}

/* ==========================================================================
   Progress
   ========================================================================== */
function viewProgress() {
  const stats = store.stats();
  const series = store.dailySeries(14);
  const max = Math.max(1, ...series.map((d) => d.count));
  const totalToday = series[series.length - 1]?.count || 0;
  const bars = series.map((d) => {
    const h = d.count ? Math.max(4, Math.round((d.count / max) * 100)) : 0;
    const today = d.key === series[series.length - 1].key;
    return `<div class="bar-col ${d.count ? 'has-data' : ''} ${today ? 'is-today' : ''}" title="${d.key} · ${d.count} 词">
      <span class="bar-val">${d.count || ''}</span>
      <div class="bar-fill" style="height:${h}%"></div>
    </div>`;
  }).join('');
  const labels = series.map((d) => `<span>${d.label}</span>`).join('');
  const unitRows = UNITS.map((u) => {
    const st = store.unitStats(u.unit);
    return `<a class="unit-prog" href="#/atlas?unit=${u.unit}&page=1" title="UNIT ${pad(u.unit)} · ${esc(u.title)}">
      <span class="up-no">${pad(u.unit)}</span><span class="up-name">Word List ${u.unit}</span>
      <span class="up-bar"><span style="width:${st.percent}%"></span></span>
      <span class="up-num">${st.mastered}/${st.total}</span>
    </a>`;
  }).join('');
  const pending = store.pendingList().length;
  const imgReady = META.imageReady || 0;
  const total = META.total || WORDS.length;
  const imgPct = total ? Math.round((imgReady / total) * 100) : 0;

  return `<div class="page progress"><div class="wrap">
    <div class="page-head">
      <div><span class="kicker">My Progress · Stored Locally</span><h1>学习进度</h1>
        <p class="lead">学习记录保存在本机浏览器（localStorage），刷新、关闭浏览器或重新打开 PWA 后仍然保留；可随时导出备份。</p></div>
      <div class="page-head-side"><span class="badge badge-source">${store.storageAvailable ? '本机存储正常' : '仅内存模式'}</span></div>
    </div>
    <div class="progress-metrics">
      <div class="pm-cell"><b>${stats.studied} <small style="font-size:15px;color:var(--muted);font-family:var(--font-mono)">/ ${total}</small></b><span>已学习 · Studied</span><small>开始过的独立词条</small></div>
      <div class="pm-cell"><b>${stats.mastered}</b><span>已掌握 · Mastered</span><small>掌握率 ${stats.percent}%</small></div>
      <div class="pm-cell"><b>${stats.learning}</b><span>学习中 · Learning</span><small>尚未标记为已掌握</small></div>
      <div class="pm-cell"><b>${pending}</b><span>待复习 · To Review</span><small>不认识优先 + 学习中</small></div>
      <div class="pm-cell"><b>${stats.favorites}</b><span>收藏 · Favorites</span><small>独立于掌握状态</small></div>
      <div class="pm-cell"><b>${stats.today}</b><span>今日学习 · Today</span><small>今日不重复词数</small></div>
    </div>

    <div class="progress-cols" style="margin-top:28px">
      <div class="chart-box">
        <div class="chart-head"><h3>最近 14 天</h3><span>每日学习词数 · 今日 ${totalToday}</span></div>
        <div class="bars">${bars}</div>
        <div class="bar-labels">${labels}</div>
        ${series.every((d) => !d.count) ? '<p class="chart-empty">还没有学习记录。完成一组学习后，这里会出现每日学习词数。</p>' : ''}
      </div>
      <div>
        <div class="section-rule" style="margin-top:0"><h2>32 个单元进度</h2></div>
        <div class="unit-progress-list">${unitRows}</div>
      </div>
    </div>

    <div class="data-panel">
      <h3>数据与备份</h3>
      <p>所有学习状态（已学习、掌握程度、认识/不认识、收藏、最近学习时间、学习次数与每日记录）都保存在本机 <code>vva:v1</code>。导出 JSON 可在其他设备导入合并；导入采用“较新的学习时间优先”，不会清空已有记录。</p>
      <div class="data-actions">
        <button type="button" class="btn btn-outline" data-action="export">${icon('download')} 导出学习记录</button>
        <button type="button" class="btn btn-outline" data-action="import-pick">${icon('upload')} 导入并合并</button>
        <input id="import-file" type="file" accept="application/json,.json" hidden>
        <button type="button" class="btn btn-outline" data-action="install">${icon('install')} 安装到主屏幕</button>
        <button type="button" class="btn btn-danger" data-action="reset-pick">${icon('trash')} 重置学习进度</button>
      </div>
      <div class="storage-note"><span class="storage-dot"></span>${store.storageAvailable ? 'localStorage 已连接 · 每次操作自动保存' : '当前浏览器禁用本地存储，进度仅在本次会话保留'} · 词库 ${total} 词 · 32 Units · 数据版本 v1${store.state.meta.migratedLegacy?.length ? ' · 已兼容迁移旧版记录键' : ''}</div>
      <div class="production-box">
        <div class="pb-text"><b>影像制作进度：${imgReady} / ${total}（${imgPct}%）</b><br>${imgReady >= total ? '全部词条影像已就绪（1,604 张写实摄影 + 238 张原创版式图解），可离线缓存后学习。' : '未就绪词条显示版式占位，影像分批生成后会自动替换。'}</div>
        <div class="unit-progress-mini" style="min-width:200px"><div class="row"><span>IMAGE PRODUCTION</span><b>${imgReady} / ${total}</b></div><div class="bar"><span style="width:${imgPct}%"></span></div></div>
      </div>
    </div>
  </div></div>`;
}

/* ==========================================================================
   Actions
   ========================================================================== */
function toast(msg, ms = 2200) {
  const root = $('#toast-root');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 220); }, ms);
}
function showToast(msg) { toast(msg); }

function openModal(inner, cls = '') {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${inner}</div>`;
  root.hidden = false;
  document.body.classList.add('modal-open');
  setTimeout(() => { const btn = root.querySelector('.modal-close'); if (btn) btn.focus(); }, 20);
}
function closeModal() {
  const root = $('#modal-root');
  if (root.hidden) return;
  root.hidden = true;
  root.innerHTML = '';
  document.body.classList.remove('modal-open');
}

function confirmResetModal() {
  openModal(`<div class="modal-head"><div><h2>重置学习进度？</h2><p>此操作不可撤销</p></div><button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button></div>
    <div class="modal-body"><p class="confirm-text">将清空全部 <b>已学习、掌握程度、认识/不认识、收藏、最近学习时间、学习次数与每日记录</b>，词库本身不会受影响。建议先点「导出学习记录」备份。</p>
    <div class="modal-actions"><button type="button" class="btn btn-outline" data-action="close-modal">取消</button><button type="button" class="btn btn-danger" data-action="confirm-reset">${icon('trash')} 确认清空</button></div></div>`, 'modal modal-sm');
}

function installHelpModal() {
  if (isStandalone()) { toast('当前已在独立应用模式中运行'); return; }
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
  openModal(`<div class="modal-head"><div><h2>安装到主屏幕</h2><p>Visual Vocabulary Atlas · PWA</p></div><button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('close')}</button></div>
    <div class="modal-body"><p class="confirm-text">${isIOS
      ? '在 iPhone / iPad 上请使用 <b>Safari</b> 打开本页：'
      : '在 Chrome / Edge 等浏览器中，可通过地址栏右侧的安装图标，或浏览器菜单安装：'}</p>
      <ol class="install-steps">${isIOS
        ? '<li>点击底部工具栏的「分享」按钮</li><li>向下滑动，选择「添加到主屏幕」</li><li>确认名称为 VVA Atlas，点击「添加」</li><li>从主屏幕打开后即为独立应用模式，支持离线使用</li>'
        : '<li>点击浏览器地址栏右侧的「安装」图标</li><li>或在浏览器菜单中选择「安装 Visual Vocabulary Atlas」</li><li>确认安装后，从桌面 / 启动台以独立窗口打开</li><li>首次打开后，已访问的词汇与影像会自动缓存，可离线学习</li>'}</ol>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">知道了</button></div></div>`, 'modal modal-sm');
}

async function handleInstall() {
  if (isStandalone()) { toast('当前已在独立应用模式中运行'); return; }
  if (ui.deferredInstall) {
    try {
      ui.deferredInstall.prompt();
      const choice = await ui.deferredInstall.userChoice;
      ui.deferredInstall = null;
      if (choice?.outcome === 'accepted') toast('正在安装 Visual Vocabulary Atlas');
      else toast('已取消安装，可随时再次点击安装');
      return;
    } catch (err) { console.warn(err); }
  }
  installHelpModal();
}

function exportProgress() {
  try {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vva-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('学习记录已导出为 JSON');
  } catch (err) { toast('导出失败：' + (err.message || '浏览器限制')); }
}

function speakFromButton(btn) {
  const word = btn.getAttribute('data-word');
  if (!word) return;
  const ok = speakWord(word, store.state.settings.rate, btn);
  if (!ok) toast('当前浏览器不支持语音朗读，请检查系统语音设置');
}

function openWordFromLink(a) {
  const from = a.getAttribute('data-from');
  const keep = a.getAttribute('data-keep-back') === '1';
  const id = (a.getAttribute('href') || '').split('/').pop();
  if (!id) return;
  if (keep) {
    // Adjacent-word navigation in the detail page: speak the incoming word once.
    ui.autoSpeakId = id;
    return;
  }
  if (from === 'atlas') {
    ui.detailBack = { id, href: currentHash().startsWith('#/atlas') ? currentHash() : `#/atlas?unit=${ui.atlas.unit}&page=${ui.atlas.page}`, label: '返回图谱' };
  } else if (from === 'library') {
    ui.detailBack = { id, href: '#/library', label: '返回词库' };
  } else if (from === 'review') {
    ui.detailBack = { id, href: `#/review?tab=${ui.review.tab}`, label: '返回复习中心' };
  } else if (from === 'home') {
    ui.detailBack = { id, href: '#/', label: '返回首页' };
  } else if (from === 'study') {
    ui.detailBack = { id, href: '#/study', label: '返回学习模式' };
  }
}

/* ==========================================================================
   Global events
   ========================================================================== */
function focusSearch(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.focus({ preventScroll: true });
  const v = el.value;
  try { el.setSelectionRange(v.length, v.length); } catch { /* noop */ }
}

function onGlobalClick(e) {
  const modalRoot = e.target.closest('#modal-root');
  if (e.target === modalRoot) { closeModal(); return; }
  const wordLink = e.target.closest('a[data-word-link]');
  if (wordLink) openWordFromLink(wordLink);

  const navStudy = e.target.closest('a[href="#/study"]');
  if (navStudy && ROUTE.name === 'study' && (ui.study.session || ui.study.result)) {
    // Clicking the Study tab while inside a session returns to the setup screen.
    e.preventDefault();
    ui.study.session = null; ui.study.result = null;
    render({ scroll: true });
    return;
  }

  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.getAttribute('data-action');

  if (action === 'reload') { location.reload(); return; }
  if (action === 'close-modal') { closeModal(); return; }
  if (action === 'install') { handleInstall(); return; }
  if (action === 'speak') { speakFromButton(el); return; }

  if (action === 'toggle-fav') {
    const id = el.getAttribute('data-id');
    const now = store.toggleFavorite(id);
    toast(now ? '已加入收藏' : '已取消收藏');
    rerender();
    return;
  }
  if (action === 'toggle-mastered') {
    const id = el.getAttribute('data-id');
    const now = !store.isMastered(id);
    store.setMastered(id, now);
    toast(now ? '已标记为掌握' : '已取消掌握标记');
    rerender();
    return;
  }
  if (action === 'assess') {
    const id = el.getAttribute('data-id');
    const result = el.getAttribute('data-result');
    const w = BY_ID.get(id);
    if (!w) return;
    if (result === 'mastered' && store.isMastered(id)) {
      store.setMastered(id, false);
      toast('已取消掌握标记，回到学习中');
    } else {
      store.mark(id, result);
      toast(result === 'unknown' ? '已标记为不认识，将优先安排复习' : result === 'mastered' ? '已标记为掌握' : '已记录为认识');
    }
    rerender();
    return;
  }

  // Atlas
  if (action === 'open-units') { openUnitsModal(); return; }
  if (action === 'select-unit') {
    const unit = Number(el.getAttribute('data-unit'));
    ui.atlas.unit = unit; ui.atlas.page = 1; ui.atlas.q = ''; ui.atlas.filter = 'all';
    closeModal();
    navigate(`#/atlas?unit=${unit}&page=1`);
    return;
  }
  if (action === 'atlas-page') {
    const pg = Number(el.getAttribute('data-page'));
    if (!Number.isFinite(pg)) return;
    ui.atlas.page = pg;
    syncAtlasUrl();
    render({ scroll: true });
    return;
  }
  if (action === 'atlas-filter') {
    const f = el.getAttribute('data-filter') || 'all';
    ui.atlas.filter = f; ui.atlas.page = 1;
    syncAtlasUrl();
    render({ scroll: false });
    return;
  }
  if (action === 'atlas-clear-q') {
    ui.atlas.q = ''; ui.atlas.page = 1;
    syncAtlasUrl();
    render({ scroll: false });
    focusSearch('atlas-search');
    return;
  }

  // Library
  if (action === 'lib-page') {
    const pg = Number(el.getAttribute('data-page'));
    ui.lib.page = pg;
    render({ scroll: true });
    return;
  }
  if (action === 'lib-letter') {
    const L = el.getAttribute('data-letter');
    ui.lib.letter = (ui.lib.letter === L && L !== 'all') ? 'all' : L;
    ui.lib.page = 1;
    render({ scroll: false });
    return;
  }
  if (action === 'lib-toggle-fav') {
    ui.lib.fav = !ui.lib.fav; ui.lib.page = 1;
    render({ scroll: false });
    return;
  }
  if (action === 'lib-clear-q') {
    ui.lib.q = ''; ui.lib.page = 1;
    render({ scroll: false });
    focusSearch('lib-search');
    return;
  }
  if (action === 'lib-reset') {
    ui.lib = { q: '', unit: 'all', pos: 'all', status: 'all', letter: 'all', fav: false, page: 1 };
    render({ scroll: false });
    return;
  }

  // Study
  if (action === 'study-mode') {
    ui.study.mode = el.getAttribute('data-mode'); ui.study.result = null;
    render({ scroll: false });
    return;
  }
  if (action === 'study-scope') {
    ui.study.scope = el.getAttribute('data-scope');
    render({ scroll: false });
    return;
  }
  if (action === 'study-count') {
    ui.study.count = Number(el.getAttribute('data-count')) || 10;
    render({ scroll: false });
    return;
  }
  if (action === 'study-start') { startStudy(); return; }
  if (action === 'study-exit') { exitSession(); return; }
  if (action === 'study-reveal') {
    const ses = ui.study.session;
    if (!ses || ses.revealed) return;
    ses.revealed = true;
    render({ scroll: false });
    return;
  }
  if (action === 'spell-check') {
    const ses = ui.study.session;
    if (!ses) return;
    const input = document.getElementById('spell-input');
    ses.typed = input ? input.value : (ses.typed || '');
    ses.checked = true;
    const w = BY_ID.get(ses.ids[ses.idx]);
    const ok = spellAccepted(w, ses.typed);
    const fb = document.getElementById('spell-feedback');
    if (fb) {
      fb.className = `spell-feedback ${ok ? 'ok' : 'no'}`;
      fb.textContent = !ses.typed.trim() ? '先输入你记得的拼写，或直接点击「显示答案」' : ok ? '拼写正确，点击「显示答案」确认词义' : '还差一点，再检查一下拼写，或直接显示答案';
    }
    return;
  }
  if (action === 'dictation-check' || action === 'dictation-reset') {
    const id = el.getAttribute('data-id');
    const w = BY_ID.get(id);
    if (!w) return;
    if (action === 'dictation-reset') {
      ui.detailDictation = { id, typed: '', checked: false, ok: false };
      render({ scroll: false });
      const input = document.getElementById('detail-dictation-input');
      if (input) input.focus();
      return;
    }
    const input = document.getElementById('detail-dictation-input');
    const typed = input ? input.value : (ui.detailDictation.typed || '');
    const ok = spellAccepted(w, typed);
    ui.detailDictation = { id, typed, checked: true, ok };
    playFeedbackTone(ok);
    // Record the dictation attempt as a self-assessment, consistent with the study records.
    if (typed.trim()) store.mark(id, ok ? 'known' : 'unknown');
    render({ scroll: false });
    const again = document.querySelector('[data-action="dictation-reset"]');
    if (again) again.focus();
    return;
  }
  if (action === 'study-answer') { answerStudy(el.getAttribute('data-result')); return; }
  if (action === 'study-again') {
    const from = ui.study.result?.from;
    ui.study.result = null;
    if (from === 'review') { navigate(`#/review?tab=${ui.review.tab}`); return; }
    render({ scroll: true });
    return;
  }
  if (action === 'study-review-missed') {
    const r = ui.study.result;
    if (!r || !r.unknown.length) return;
    ui.study.session = { mode: 'en-zh', scope: 'review', ids: [...r.unknown], idx: 0, revealed: false, typed: '', answers: [], from: 'study' };
    ui.study.result = null;
    store.addSession();
    render({ scroll: true });
    return;
  }

  // Review
  if (action === 'review-tab') {
    const tab = el.getAttribute('data-tab');
    if (!REVIEW_TABS.some((t) => t.id === tab)) return;
    ui.review.tab = tab; ui.review.limit = 40;
    history.replaceState(null, '', `#/review?tab=${tab}`);
    render({ scroll: false });
    return;
  }
  if (action === 'review-more') {
    ui.review.limit += 40;
    render({ scroll: false });
    return;
  }
  if (action === 'review-start') {
    startReviewSession(el.getAttribute('data-tab'));
    return;
  }

  // Progress
  if (action === 'export') { exportProgress(); return; }
  if (action === 'import-pick') { const inp = document.getElementById('import-file'); if (inp) inp.click(); return; }
  if (action === 'reset-pick') { confirmResetModal(); return; }
  if (action === 'confirm-reset') {
    store.reset();
    closeModal();
    toast('学习进度已清空');
    rerender();
    return;
  }
}

function onGlobalInput(e) {
  const t = e.target;
  if (t.id === 'atlas-search') {
    if (ui.composing) return;
    ui.atlas.q = t.value;
    clearTimeout(ui.searchTimer);
    ui.searchTimer = setTimeout(() => {
      ui.atlas.page = 1;
      syncAtlasUrl();
      render({ scroll: false });
      focusSearch('atlas-search');
    }, 280);
  } else if (t.id === 'lib-search') {
    if (ui.composing) return;
    ui.lib.q = t.value;
    clearTimeout(ui.searchTimer);
    ui.searchTimer = setTimeout(() => {
      ui.lib.page = 1;
      render({ scroll: false });
      focusSearch('lib-search');
    }, 260);
  } else if (t.id === 'spell-input') {
    const ses = ui.study.session;
    if (ses) { ses.typed = t.value; ses.checked = false; }
  } else if (t.id === 'detail-dictation-input') {
    ui.detailDictation.typed = t.value;
  }
}

function onGlobalChange(e) {
  const t = e.target;
  if (t.id === 'lib-unit') { ui.lib.unit = t.value; ui.lib.page = 1; render({ scroll: false }); }
  else if (t.id === 'lib-pos') { ui.lib.pos = t.value; ui.lib.page = 1; render({ scroll: false }); }
  else if (t.id === 'lib-status') { ui.lib.status = t.value; ui.lib.page = 1; render({ scroll: false }); }
  else if (t.id === 'study-unit') { ui.study.unit = Number(t.value) || 1; render({ scroll: false }); }
  else if (t.id === 'import-file') {
    const file = t.files && t.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const { merged } = store.importJSON(String(reader.result));
        toast(merged ? `导入完成，合并了 ${merged} 条较新的学习记录` : '导入完成，没有比本机更新的记录');
        rerender();
      } catch (err) { toast('导入失败：' + (err.message || 'JSON 格式无效')); }
      t.value = '';
    };
    reader.onerror = () => { toast('读取文件失败'); t.value = ''; };
    reader.readAsText(file, 'utf-8');
  }
}

function onGlobalKey(e) {
  if (e.key === 'Escape') {
    if (!$('#modal-root').hidden) { closeModal(); return; }
    if (ROUTE.name === 'study' && ui.study.session) { exitSession(); }
    return;
  }
  // Dictation on the detail page: Enter submits, unless feedback is already shown.
  if (e.target && e.target.id === 'detail-dictation-input') {
    if (e.key === 'Enter') {
      e.preventDefault();
      const id = ui.detailDictation.id;
      if (id && !ui.detailDictation.checked) {
        const btn = document.querySelector(`[data-action="dictation-check"][data-id="${id}"]`);
        if (btn) btn.click();
      }
    }
    return;
  }
  if (ROUTE.name !== 'study' || !ui.study.session) return;
  if (!$('#modal-root').hidden) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || tag === 'a') {
    if (tag === 'input' && e.key === 'Enter' && e.target.id === 'spell-input') {
      e.preventDefault();
      const btn = document.querySelector('[data-action="spell-check"]');
      if (btn) btn.click();
    }
    return;
  }
  const ses = ui.study.session;
  if (e.key === ' ' || e.key === 'Enter') {
    if (!ses.revealed) { e.preventDefault(); ses.revealed = true; render({ scroll: false }); }
  } else if (ses.revealed && ['1', '2', '3'].includes(e.key)) {
    e.preventDefault();
    answerStudy({ '1': 'unknown', '2': 'known', '3': 'mastered' }[e.key]);
  }
}

function setupGlobalEvents() {
  document.addEventListener('click', onGlobalClick);
  document.addEventListener('input', onGlobalInput);
  document.addEventListener('change', onGlobalChange);
  document.addEventListener('keydown', onGlobalKey);
  document.addEventListener('compositionstart', () => { ui.composing = true; });
  document.addEventListener('compositionend', (e) => {
    ui.composing = false;
    // Trigger the debounced search once composition finishes.
    const t = e.target;
    if (t && (t.id === 'atlas-search' || t.id === 'lib-search')) onGlobalInput({ target: t });
  });
  document.addEventListener('error', (e) => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.classList.contains('word-img')) {
      const box = t.closest('.word-media');
      if (box) box.classList.add('is-error');
    }
  }, true);
  window.addEventListener('hashchange', onRouteChange);
  window.addEventListener('storage', (e) => {
    if (e.key === 'vva:v1' && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        store.state = parsed;
        rerender();
        toast('已同步另一个标签页的学习记录');
      } catch { /* ignore */ }
    }
  });
  window.addEventListener('online', () => { updateOfflineBar(); toast('网络已恢复，未缓存的影像会按需加载'); });
  window.addEventListener('offline', updateOfflineBar);
}

/* ==========================================================================
   PWA: service worker, install prompt, offline bar
   ========================================================================== */
function updateOfflineBar() {
  const bar = $('#offline-bar');
  if (!bar) return;
  if (navigator.onLine) { bar.hidden = true; bar.innerHTML = ''; return; }
  bar.hidden = false;
  bar.innerHTML = `${icon('wifioff')} 离线模式 · 已缓存的词条与影像仍可学习；联网后会自动加载未缓存影像。`;
}

function setupPwa() {
  updateOfflineBar();
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ui.deferredInstall = e;
  });
  window.addEventListener('appinstalled', () => { ui.deferredInstall = null; toast('已安装到主屏幕，可从桌面独立打开'); });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const registerSW = () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('新版本已缓存，重新打开应用后生效', 3200);
          });
        });
      }).catch((err) => console.warn('[VVA] SW registration failed', err));
    };
    // The app boots after fetching data/words.json, so window "load" may already have fired.
    if (document.readyState === 'complete') registerSW();
    else window.addEventListener('load', registerSW, { once: true });
  }
}

boot();
