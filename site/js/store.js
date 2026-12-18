/**
 * Local learning store for Visual Vocabulary Atlas.
 * - One independent record per word (id = "u01-001" ...).
 * - Persists to localStorage under "vva:v1"; never overwrites legacy data.
 * - Tolerates legacy progress keys and merges them once, non-destructively.
 */
const KEY = 'vva:v1';
const LEGACY_KEYS = ['vva-progress', 'vva_progress', 'vocab_progress', 'wordProgress', 'vva:progress'];

export const STATUS = { NEW: 'new', LEARNING: 'learning', MASTERED: 'mastered' };

function nowIso() { return new Date().toISOString(); }

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultState() {
  return {
    version: 1,
    words: {},
    daily: {},
    settings: { rate: 0.9, voice: 'en-US' },
    meta: { createdAt: nowIso(), lastOpened: nowIso(), migratedLegacy: [] },
  };
}

function emptyRecord() {
  return {
    status: STATUS.NEW,
    confidence: null, // 'know' | 'unknown' | null
    favorite: false,
    views: 0,
    correct: 0,
    wrong: 0,
    lastStudied: null,
    masteredAt: null,
    firstStudied: null,
  };
}

function normalizeRecord(raw) {
  const r = emptyRecord();
  if (!raw || typeof raw !== 'object') return r;
  const status = raw.status || (raw.mastered ? 'mastered' : (raw.learning ? 'learning' : 'new'));
  r.status = ['new', 'learning', 'mastered'].includes(status) ? status : 'new';
  r.confidence = ['know', 'unknown'].includes(raw.confidence) ? raw.confidence : (raw.unknown ? 'unknown' : (raw.known ? 'know' : null));
  r.favorite = Boolean(raw.favorite ?? raw.starred ?? raw.bookmarked);
  r.views = Number(raw.views ?? raw.studyCount ?? raw.count ?? 0) || 0;
  r.correct = Number(raw.correct ?? raw.knownCount ?? 0) || 0;
  r.wrong = Number(raw.wrong ?? raw.unknownCount ?? 0) || 0;
  r.lastStudied = raw.lastStudied || raw.lastStudy || raw.updatedAt || null;
  r.masteredAt = raw.masteredAt || (r.status === 'mastered' ? r.lastStudied : null);
  r.firstStudied = raw.firstStudied || r.lastStudied;
  return r;
}

export class Store {
  constructor() {
    this.words = [];
    this.byId = new Map();
    this.byHead = new Map();
    this.state = defaultState();
    this.storageAvailable = true;
    this.listeners = new Set();
  }

  init(words) {
    this.words = words;
    this.byId = new Map(words.map((w) => [w.id, w]));
    this.byHead = new Map(words.map((w) => [w.headword.toLowerCase(), w]));
    this.state = this._load();
    this._migrateLegacy();
    this.state.meta.lastOpened = nowIso();
    this.save();
    return this;
  }

  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this.state); }

  _load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaultState();
      const base = defaultState();
      base.settings = { ...base.settings, ...(parsed.settings || {}) };
      base.meta = { ...base.meta, ...(parsed.meta || {}), migratedLegacy: parsed.meta?.migratedLegacy || [] };
      base.daily = parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {};
      const words = parsed.words && typeof parsed.words === 'object' ? parsed.words : {};
      for (const [id, rec] of Object.entries(words)) {
        if (this.byId.has(id)) base.words[id] = normalizeRecord(rec);
      }
      return base;
    } catch (err) {
      console.warn('[VVA] failed to read local progress', err);
      return defaultState();
    }
  }

  _migrateLegacy() {
    const already = new Set(this.state.meta.migratedLegacy || []);
    let migrated = 0;
    for (const key of LEGACY_KEYS) {
      let raw;
      try { raw = localStorage.getItem(key); } catch { continue; }
      if (!raw || already.has(key)) continue;
      try {
        const parsed = JSON.parse(raw);
        const entries = [];
        if (Array.isArray(parsed)) {
          for (const item of parsed) if (item && typeof item === 'object') entries.push([item.id || item.word || item.headword, item]);
        } else if (parsed && typeof parsed === 'object') {
          const inner = parsed.words || parsed.progress || parsed;
          for (const [k, v] of Object.entries(inner)) if (v && typeof v === 'object') entries.push([k, v]);
        }
        for (const [rawKey, rec] of entries) {
          if (!rawKey) continue;
          const word = this.byId.get(rawKey) || this.byHead.get(String(rawKey).toLowerCase());
          if (!word) continue;
          // Non-destructive: existing vva:v1 records always win.
          if (this.state.words[word.id]) continue;
          const norm = normalizeRecord(rec);
          if (norm.status !== 'new' || norm.favorite || norm.views) {
            this.state.words[word.id] = norm;
            migrated++;
          }
        }
        already.add(key);
      } catch (err) {
        console.warn('[VVA] legacy key skipped', key, err);
      }
    }
    this.state.meta.migratedLegacy = [...already];
    if (migrated) console.info(`[VVA] migrated ${migrated} records from legacy storage`);
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
      this.storageAvailable = true;
    } catch (err) {
      this.storageAvailable = false;
      console.warn('[VVA] localStorage unavailable, progress kept in memory only', err);
    }
    this.emit();
  }

  rec(id) { return this.state.words[id] || null; }
  status(id) { return this.rec(id)?.status || STATUS.NEW; }
  isFavorite(id) { return Boolean(this.rec(id)?.favorite); }
  isMastered(id) { return this.status(id) === STATUS.MASTERED; }
  isStudied(id) { const r = this.rec(id); return Boolean(r && (r.status !== STATUS.NEW || r.lastStudied)); }

  _ensure(id) {
    if (!this.state.words[id]) this.state.words[id] = emptyRecord();
    return this.state.words[id];
  }

  _touchDaily(id) {
    const key = todayKey();
    if (!this.state.daily[key]) this.state.daily[key] = { ids: [], sessions: 0 };
    const d = this.state.daily[key];
    if (!Array.isArray(d.ids)) d.ids = [];
    if (!d.ids.includes(id)) d.ids.push(id);
    return d;
  }

  addSession() {
    const key = todayKey();
    if (!this.state.daily[key]) this.state.daily[key] = { ids: [], sessions: 0 };
    this.state.daily[key].sessions = (this.state.daily[key].sessions || 0) + 1;
    this.save();
  }

  /** Self-assessment from study or detail page: 'known' | 'unknown' | 'mastered'. */
  mark(id, result) {
    if (!this.byId.has(id)) return;
    const r = this._ensure(id);
    const t = nowIso();
    if (!r.firstStudied) r.firstStudied = t;
    r.lastStudied = t;
    r.views += 1;
    if (result === 'mastered') {
      r.status = STATUS.MASTERED;
      r.confidence = 'know';
      r.correct += 1;
      r.masteredAt = t;
    } else if (result === 'known') {
      r.confidence = 'know';
      r.correct += 1;
      if (r.status !== STATUS.MASTERED) r.status = STATUS.LEARNING;
    } else if (result === 'unknown') {
      r.confidence = 'unknown';
      r.wrong += 1;
      r.status = STATUS.LEARNING;
      r.masteredAt = null;
    }
    this._touchDaily(id);
    this.save();
  }

  /** Mark mastered / unmastered without counting as a study view. */
  setMastered(id, value) {
    if (!this.byId.has(id)) return;
    const r = this._ensure(id);
    const t = nowIso();
    if (value) {
      r.status = STATUS.MASTERED;
      r.confidence = 'know';
      r.masteredAt = t;
      r.lastStudied = r.lastStudied || t;
      r.firstStudied = r.firstStudied || t;
      if (!this.state.daily[todayKey()]?.ids?.includes(id)) this._touchDaily(id);
    } else {
      r.status = r.lastStudied ? STATUS.LEARNING : STATUS.NEW;
      r.masteredAt = null;
      if (r.confidence === 'know' && !r.lastStudied) r.confidence = null;
    }
    this.save();
  }

  toggleFavorite(id) {
    if (!this.byId.has(id)) return false;
    const r = this._ensure(id);
    r.favorite = !r.favorite;
    this.save();
    return r.favorite;
  }

  /** Rebuild daily ids after an import. */
  _normalizeDaily(daily) {
    const out = {};
    if (!daily || typeof daily !== 'object') return out;
    for (const [k, v] of Object.entries(daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
      const ids = Array.isArray(v.ids) ? v.ids.filter((id) => this.byId.has(id)) : [];
      out[k] = { ids: [...new Set(ids)], sessions: Number(v.sessions) || 0 };
    }
    return out;
  }

  exportJSON() {
    return JSON.stringify({
      app: 'Visual Vocabulary Atlas',
      exportedAt: nowIso(),
      version: 1,
      words: this.state.words,
      daily: this.state.daily,
      settings: this.state.settings,
    }, null, 2);
  }

  /** Merge imported progress; newer lastStudied wins per word. */
  importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') throw new Error('文件格式无效');
    const incomingWords = parsed.words || parsed.progress || (parsed.version === 1 ? parsed : null);
    if (!incomingWords || typeof incomingWords !== 'object') throw new Error('未找到学习记录');
    let merged = 0;
    for (const [id, raw] of Object.entries(incomingWords)) {
      if (!this.byId.has(id)) continue;
      const inc = normalizeRecord(raw);
      const cur = this.state.words[id];
      if (!cur || (inc.lastStudied && (!cur.lastStudied || inc.lastStudied > cur.lastStudied))) {
        this.state.words[id] = inc;
        merged++;
      }
    }
    if (parsed.daily) {
      const incDaily = this._normalizeDaily(parsed.daily);
      for (const [k, v] of Object.entries(incDaily)) {
        if (!this.state.daily[k]) this.state.daily[k] = v;
        else {
          this.state.daily[k].ids = [...new Set([...(this.state.daily[k].ids || []), ...v.ids])];
          this.state.daily[k].sessions = Math.max(this.state.daily[k].sessions || 0, v.sessions || 0);
        }
      }
    }
    this.save();
    return { merged };
  }

  reset() {
    const keepSettings = this.state.settings;
    const keepMeta = { ...this.state.meta, migratedLegacy: this.state.meta.migratedLegacy };
    this.state = defaultState();
    this.state.settings = keepSettings;
    this.state.meta = keepMeta;
    this.save();
  }

  stats() {
    let studied = 0, mastered = 0, learning = 0, unknown = 0, favorites = 0;
    for (const w of this.words) {
      const r = this.state.words[w.id];
      if (!r) continue;
      if (r.favorite) favorites++;
      if (r.status === STATUS.MASTERED) mastered++;
      if (r.status === STATUS.LEARNING) learning++;
      if (r.status !== STATUS.NEW || r.lastStudied) studied++;
      if (r.confidence === 'unknown' && r.status !== STATUS.MASTERED) unknown++;
    }
    const today = this.state.daily[todayKey()];
    const todayCount = today?.ids?.length || 0;
    return {
      total: this.words.length,
      studied, mastered, learning, unknown, favorites, today: todayCount,
      newCount: this.words.length - studied,
      percent: this.words.length ? Math.round((mastered / this.words.length) * 100) : 0,
      studiedPercent: this.words.length ? Math.round((studied / this.words.length) * 100) : 0,
    };
  }

  unitStats(unit) {
    const list = this.words.filter((w) => w.unit === unit);
    let studied = 0, mastered = 0;
    for (const w of list) {
      const r = this.state.words[w.id];
      if (r?.status === STATUS.MASTERED) mastered++;
      if (r && (r.status !== STATUS.NEW || r.lastStudied)) studied++;
    }
    return { total: list.length, studied, mastered, percent: list.length ? Math.round((mastered / list.length) * 100) : 0 };
  }

  dailySeries(days = 14) {
    const out = [];
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(base);
      d.setDate(base.getDate() - i);
      const key = todayKey(d);
      out.push({ key, label: `${d.getMonth() + 1}/${d.getDate()}`, weekday: '日一二三四五六'[d.getDay()], count: this.state.daily[key]?.ids?.length || 0 });
    }
    return out;
  }

  pendingList() {
    const rows = [];
    for (const w of this.words) {
      const r = this.state.words[w.id];
      if (!r || r.status === STATUS.MASTERED) continue;
      if (r.status === STATUS.LEARNING || r.confidence === 'unknown') rows.push({ w, r });
    }
    rows.sort((a, b) => {
      const ua = a.r.confidence === 'unknown' ? 0 : 1;
      const ub = b.r.confidence === 'unknown' ? 0 : 1;
      if (ua !== ub) return ua - ub;
      return String(a.r.lastStudied || '').localeCompare(String(b.r.lastStudied || ''));
    });
    return rows.map((x) => x.w);
  }

  recentList(limit = 0) {
    const rows = [];
    for (const w of this.words) {
      const r = this.state.words[w.id];
      if (r?.lastStudied) rows.push({ w, t: r.lastStudied });
    }
    rows.sort((a, b) => b.t.localeCompare(a.t));
    const list = rows.map((x) => x.w);
    return limit ? list.slice(0, limit) : list;
  }

  listByStatus(kind) {
    if (kind === 'pending') return this.pendingList();
    if (kind === 'new') return this.words.filter((w) => !this.isStudied(w.id));
    if (kind === 'learning') return this.words.filter((w) => this.status(w.id) === STATUS.LEARNING);
    if (kind === 'mastered') return this.words.filter((w) => this.status(w.id) === STATUS.MASTERED);
    if (kind === 'favorites') return this.words.filter((w) => this.isFavorite(w.id));
    if (kind === 'recent') return this.recentList();
    return this.words;
  }
}
