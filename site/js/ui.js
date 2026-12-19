/** Presentation helpers shared by all views. */

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-6h5v6"/>',
  atlas: '<rect x="3" y="3" width="7.5" height="7.5"/><rect x="13.5" y="3" width="7.5" height="7.5"/><rect x="3" y="13.5" width="7.5" height="7.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5"/>',
  library: '<path d="M4 5h16M4 10h16M4 15h10M4 20h7"/><circle cx="18.5" cy="17.5" r="2.5"/>',
  study: '<path d="M12 6.5C10.5 5 8 4.5 4 5v13c4-.5 6.5 0 8 1.5 1.5-1.5 4-2 8-1.5V5c-4-.5-6.5 0-8 1.5Z"/><path d="M12 6.5V19.5"/>',
  review: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/><path d="M12 8v4.5l3 1.8"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  star: '<path d="m12 3 2.7 5.7 6.2.8-4.6 4.3 1.2 6.2L12 17l-5.5 3 1.2-6.2L3.1 9.5l6.2-.8L12 3Z"/>',
  bookmark: '<path d="M6 3.5h12v17l-6-4-6 4v-17Z"/>',
  check: '<path d="m4.5 12.5 5 5L20 6.5"/>',
  play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
  volume: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  repeat: '<path d="M4 11V9a3 3 0 0 1 3-3h12"/><path d="m16 3 3 3-3 3"/><path d="M20 13v2a3 3 0 0 1-3 3H5"/><path d="m8 21-3-3 3-3"/>',
  left: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  right: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  shuffle: '<path d="M3 7h3.5c5 0 6 10 11 10H21"/><path d="m18 14 3 3-3 3"/><path d="M3 17h3.5c1.7 0 3-.9 4.1-2.1M13.5 8.6C14.5 7.7 15.8 7 17.5 7H21"/><path d="m18 4 3 3-3 3"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  image: '<rect x="3" y="4.5" width="18" height="15"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m3 17 5.5-5 4.5 4 3.5-3 4.5 4"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  translate: '<path d="M4 5h9M8.5 3v2M6 5c.5 4 3 7 7 8.5M11 5c-.8 4.5-3.5 8-7 10"/><path d="M13 20l4-10 4 10M14.5 16.5h5"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  install: '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M10.5 18.5h3"/><path d="M12 6.5v7M9 10.5l3 3 3-3"/>',
  wifioff: '<path d="M3 3l18 18"/><path d="M8.5 14.5a5 5 0 0 1 5.5-1.1M5 11a10 10 0 0 1 4-2.4M2 7.5a15 15 0 0 1 5.3-3.3M14.5 5.4A15 15 0 0 1 22 7.5M17 11a10 10 0 0 0-2.5-1.7"/><circle cx="12" cy="18.5" r="1"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z"/><path d="M5 16.5A2.5 2.5 0 0 1 7.5 14H19"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
  flag: '<path d="M5 21V4M5 5h12l-2 4 2 4H5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
};

export function icon(name, cls = '') {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function pad(n, len = 2) { return String(n).padStart(len, '0'); }

export function posLabel(word) {
  const tags = word.posTags || [];
  return tags.length ? tags.join(' / ') : '';
}

export function firstSense(word) {
  return word.senses?.[0] || { pos: '', meaning: '' };
}

export function shortMeaning(word, max = 42) {
  const all = word.senses.map((s) => s.meaning).join('；');
  return all.length > max ? all.slice(0, max) + '…' : all;
}

/** 4:3 media box with built-in placeholder, lazy loading and error fallback. */
export function media(word, opts = {}) {
  const { eager = false, extra = '' } = opts;
  const img = word.image;
  const ready = Boolean(img && img.file);
  const ph = `<div class="media-fallback" aria-hidden="true">
      <span class="ph-top"><span>PLATE ${pad(word.unitIndex, 3)}</span><span>VVA</span></span>
      <span class="ph-mid">${esc((word.headword || '?').trim().charAt(0).toUpperCase())}</span>
      <span class="ph-bottom"><span>版式占位</span><span>PLATE</span></span>
    </div>`;
  const image = ready
    ? `<img class="word-img" src="./${esc(img.file)}" alt="${esc(img.alt || word.headword)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" width="800" height="600" draggable="false">`
    : '';
  return `<div class="word-media ${ready ? 'is-ready' : 'no-image'} ${extra}" data-word="${esc(word.id)}">${ph}${image}</div>`;
}

export function statusMark(word, rec) {
  if (!rec) return '';
  const marks = [];
  if (rec.status === 'mastered') marks.push(`<span class="mark mark-mastered" title="已掌握">${icon('check')}</span>`);
  else if (rec.status === 'learning') marks.push('<span class="mark mark-learning" title="学习中"></span>');
  if (rec.favorite) marks.push(`<span class="mark mark-fav" title="已收藏">${icon('bookmark')}</span>`);
  return marks.length ? `<div class="card-marks">${marks.join('')}</div>` : '';
}

/** Group original knowledge notes while preserving their exact wording. */
export function groupNotes(notes = []) {
  const groups = [];
  let current = null;
  const push = (type) => {
    current = { type, items: [] };
    groups.push(current);
  };
  const titleOf = (t) => ({
    mnemonic: ['记忆方法', 'MEMORY HOOK'],
    collocation: ['搭配与短语', 'COLLOCATIONS'],
    derivative: ['派生与相关词', 'WORD FAMILY'],
    comparison: ['辨析', 'COMPARE'],
    usage: ['用法提示', 'USAGE'],
  }[t] || ['补充说明', 'NOTE']);
  for (const note of notes) {
    if (note.type === 'comparison') { push('comparison'); current.items.push(note); continue; }
    if (note.type === 'usage' && current?.type === 'comparison') { current.items.push(note); continue; }
    if (!current || current.type !== note.type) push(note.type);
    current.items.push(note);
  }
  return groups.map((g) => ({ ...g, title: titleOf(g.type)[0], kicker: titleOf(g.type)[1] }));
}

/** Speak an English headword with the browser's US English voice. */
export function speakWord(headword, rate = 0.9, btn = null) {
  if (!('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const text = String(headword).replace(/\(([^)]*)\)/g, '$1').replace(/\//g, ', ');
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = Math.min(1.4, Math.max(0.5, Number(rate) || 0.9));
    u.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const us = voices.filter((v) => /^en[-_]US/i.test(v.lang));
    const pick = us.find((v) => /Samantha|Aria|Jenny|Google US English|Microsoft.*(Aria|Jenny|Guy|Zira)/i.test(v.name)) || us[0]
      || voices.find((v) => /^en/i.test(v.lang));
    if (pick) u.voice = pick;
    if (btn) {
      btn.classList.add('is-speaking');
      const clear = () => btn.classList.remove('is-speaking');
      u.onend = clear; u.onerror = clear;
      setTimeout(clear, 4000);
    }
    window.speechSynthesis.speak(u);
    return true;
  } catch (err) {
    console.warn('[VVA] speech failed', err);
    return false;
  }
}

let _feedbackCtx = null;
/** Play a short synthesized chime for dictation feedback (no external audio file). */
export function playFeedbackTone(correct = true) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    if (!_feedbackCtx) _feedbackCtx = new AC();
    const ctx = _feedbackCtx;
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    // Correct: bright rising arpeggio C5-E5-G5. Wrong: softer falling A4-F4.
    const seq = correct
      ? [{ f: 523.25, t: 0 }, { f: 659.25, t: 0.09 }, { f: 783.99, t: 0.18 }]
      : [{ f: 440, t: 0 }, { f: 349.23, t: 0.13 }];
    for (const { f, t } of seq) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + t);
      gain.gain.setValueAtTime(0.0001, now + t);
      gain.gain.exponentialRampToValueAtTime(correct ? 0.15 : 0.12, now + t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t);
      osc.stop(now + t + 0.3);
    }
    return true;
  } catch (err) {
    console.warn('[VVA] feedback tone failed', err);
    return false;
  }
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 60e3) return '刚刚';
  if (diff < 3600e3) return `${Math.floor(diff / 60e3)} 分钟前`;
  if (diff < 86400e3) return `${Math.floor(diff / 3600e3)} 小时前`;
  if (diff < 7 * 86400e3) return `${Math.floor(diff / 86400e3)} 天前`;
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
