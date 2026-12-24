/* حافظه‌های جدا (نسخه سازگار با کدهای قدیمی و متصل به MemoryManager) */
(function (root) {
  const LIMITS = { conversation: 40, knowledge: 200, episodic: 100, semantic: 200, preferences: 50, tools: 50 };
  function create(store) {
    const MM = root.MemoryManager || (typeof require === 'function' ? (() => { try { return require('./memory-manager.js'); } catch { return null; } })() : null);
    if (MM) return MM.create(store);
    const check = k => { if (!LIMITS[k]) throw new Error('نوع حافظهٔ ناشناخته: ' + k); return 'mem16.' + k; };
    const list = k => { try { return JSON.parse(store.getItem(check(k))) || []; } catch { return []; } };
    const add = (k, item) => { const a = [...list(k), { ...item, at: Date.now() }].slice(-LIMITS[k]); try { store.setItem(check(k), JSON.stringify(a)); } catch {} };
    const clear = () => Object.keys(LIMITS).forEach(k => { try { store.removeItem(check(k)); } catch {} });
    return { add, list, clear };
  }
  if (typeof module !== 'undefined') module.exports = { create }; else root.MEMORY = { create };
})(typeof window !== 'undefined' ? window : globalThis);
