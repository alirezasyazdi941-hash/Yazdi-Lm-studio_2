/* مدیر حافظه با ۶ لایهٔ کاملاً تفکیک‌شده:
   ۱) conversation (حافظه مکالمه)
   ۲) knowledge    (حافظه دانشی)
   ۳) episodic     (حافظه رویدادی)
   ۴) semantic     (حافظه معنایی)
   ۵) preferences  (ترجیحات کاربر)
   ۶) tools        (ابزارها و آمار اجرا) */
(function (root) {
  const LAYERS = {
    conversation: { label: 'مکالمه', key: 'aylm.mem.conversation', limit: 200 },
    knowledge: { label: 'دانشی', key: 'aylm.mem.knowledge', limit: 500 },
    episodic: { label: 'رویدادی', key: 'aylm.mem.episodic', limit: 250 },
    semantic: { label: 'معنایی', key: 'aylm.mem.semantic', limit: 500 },
    preferences: { label: 'ترجیحات', key: 'aylm.mem.preferences', limit: 100 },
    tools: { label: 'ابزارها', key: 'aylm.mem.tools', limit: 120 }
  };

  function createFallbackStore() {
    const map = new Map();
    return {
      getItem: k => map.has(k) ? map.get(k) : null,
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: k => map.delete(k)
    };
  }

  function create(store) {
    const st = store || (typeof localStorage !== 'undefined' ? localStorage : createFallbackStore());
    const meta = layer => {
      if (!LAYERS[layer]) throw new Error('نوع حافظهٔ ناشناخته: ' + layer);
      return LAYERS[layer];
    };
    const read = layer => {
      try {
        const raw = st.getItem(meta(layer).key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch { return []; }
    };
    const write = (layer, arr) => {
      const m = meta(layer);
      const sliced = arr.slice(-m.limit);
      try { st.setItem(m.key, JSON.stringify(sliced)); } catch {}
      return sliced;
    };

    const add = (layer, item) => {
      const arr = read(layer);
      const rec = { ...item, id: item.id || (layer[0] + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)), at: item.at || Date.now() };
      arr.push(rec);
      write(layer, arr);
      return rec;
    };
    const list = layer => read(layer);
    const clearLayer = layer => { try { st.removeItem(meta(layer).key); } catch {} };
    const clear = () => Object.keys(LAYERS).forEach(clearLayer);

    const search = (layer, query) => {
      const q = String(query || '').toLowerCase().trim();
      if (!q) return read(layer);
      return read(layer).filter(x => JSON.stringify(x).toLowerCase().includes(q));
    };

    // دسترسی ساختاریافته به ترجیحات (کلید-مقدار در لایه preferences)
    const getPref = (key, fallback = null) => {
      const found = read('preferences').findLast(x => x.key === key);
      return found ? found.value : fallback;
    };
    const setPref = (key, value) => {
      const arr = read('preferences').filter(x => x.key !== key);
      arr.push({ key, value, at: Date.now() });
      write('preferences', arr);
      return value;
    };

    // ثبت و آمار ابزارها در لایه tools
    const recordTool = (name, ok, ms = 0, info = '') => {
      const arr = read('tools');
      const existing = arr.find(t => t.name === name);
      if (existing) {
        existing.runs = (existing.runs || 0) + 1;
        existing.okRuns = (existing.okRuns || 0) + (ok ? 1 : 0);
        existing.avgMs = Math.round(((existing.avgMs || 0) * (existing.runs - 1) + ms) / existing.runs);
        existing.lastAt = Date.now();
        if (info) existing.info = info;
      } else {
        arr.push({ name, runs: 1, okRuns: ok ? 1 : 0, avgMs: Math.round(ms), info, at: Date.now(), lastAt: Date.now() });
      }
      write('tools', arr);
    };

    // ثبت رخداد در حافظه رویدادی
    const recordEvent = (type, payload = {}) => add('episodic', { type, ...payload });

    // ثبت مفهوم یا رابطه در حافظه معنایی
    const recordSemantic = (subject, relation, object, metaInfo = {}) =>
      add('semantic', { subject, relation, object, ...metaInfo });

    // مهاجرت خودکار از کلیدهای قدیمی mem16.*
    function migrateLegacy() {
      for (const layer of Object.keys(LAYERS)) {
        try {
          const oldRaw = st.getItem('mem16.' + layer);
          if (!oldRaw) continue;
          const oldArr = JSON.parse(oldRaw);
          if (Array.isArray(oldArr) && oldArr.length && !read(layer).length) {
            write(layer, oldArr);
          }
        } catch {}
      }
    }
    migrateLegacy();

    const stats = () => {
      const out = {};
      for (const [k, m] of Object.entries(LAYERS)) out[k] = { label: m.label, count: read(k).length, limit: m.limit };
      return out;
    };

    const exportAll = () => {
      const dump = { version: 2, exportedAt: new Date().toISOString(), layers: {} };
      for (const k of Object.keys(LAYERS)) dump.layers[k] = read(k);
      return dump;
    };

    const importAll = dump => {
      if (!dump || typeof dump !== 'object') return false;
      const src = dump.layers || dump;
      for (const k of Object.keys(LAYERS)) {
        if (Array.isArray(src[k])) write(k, src[k]);
      }
      return true;
    };

    return {
      layers: LAYERS,
      add, list, search, clear, clearLayer,
      getPref, setPref,
      recordTool, recordEvent, recordSemantic,
      stats, exportAll, importAll
    };
  }

  const api = { create, LAYERS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MemoryManager = api;
})(typeof window !== 'undefined' ? window : globalThis);
