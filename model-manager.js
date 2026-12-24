/* مدیر مدل (Model Manager): مدل محلی (کانتکست بلند >384)، ذخیره در IndexedDB، بسته‌بندی چندمنبعی و مدل بزرگ اختیاری */
(function (root) {
  function create({ memory, onStateChange } = {}) {
    const lm = { w: null, ready: false, mini: false, msg: '', n: 0, p: {}, nativeCtx: 384, effectiveCtx: 2048 };
    const notify = () => { if (typeof onStateChange === 'function') onStateChange(getStatus()); };

    const getContextBudget = () => Number(memory?.getPref?.('contextWindow', 2048)) || 2048;
    const setContextBudget = async ctx => {
      const val = Math.max(384, Math.min(4096, Number(ctx) || 2048));
      if (memory?.setPref) memory.setPref('contextWindow', val);
      lm.effectiveCtx = val;
      if (lm.ready && lm.w) {
        try {
          const r = await call({ cmd: 'setCtx', maxCtx: val });
          if (r?.effectiveCtx) lm.effectiveCtx = r.effectiveCtx;
        } catch {}
      }
      notify();
      return val;
    };

    const getConfig = () => memory?.getPref?.('apiCfg', {}) || {};
    const setConfig = cfg => {
      if (memory?.setPref) memory.setPref('apiCfg', cfg);
      notify();
    };
    const isOnlyLocal = () => !!memory?.getPref?.('onlyLocal', false);
    const setOnlyLocal = v => { if (memory?.setPref) memory.setPref('onlyLocal', !!v); notify(); };
    const getLam = () => Number(memory?.getPref?.('lam', 0.8));
    const setLam = v => { if (memory?.setPref) memory.setPref('lam', Number(v)); };

    const db = (mode_, fn) => new Promise((ok, no) => {
      const o = indexedDB.open('alireza-yazdi-lm', 1);
      o.onupgradeneeded = () => o.result.createObjectStore('f');
      o.onerror = () => no(o.error);
      o.onsuccess = () => {
        const t = o.result.transaction('f', mode_);
        const r = fn(t.objectStore('f'));
        t.oncomplete = () => { o.result.close(); ok(r.result); };
        t.onerror = () => { o.result.close(); no(t.error); };
      };
    });

    function call(msg, onPartial) {
      return new Promise((ok, no) => {
        if (!lm.w) return no(Error('مدل بارگذاری نشده است'));
        const id = ++lm.n;
        lm.p[id] = { ok, no, onPartial };
        lm.w.postMessage({ ...msg, id });
      });
    }

    function stopModel() {
      if (lm.w) lm.w.terminate();
      Object.values(lm.p).forEach(x => x.no(Error('مدل متوقف شد')));
      lm.w = null; lm.p = {}; lm.ready = false; lm.mini = false;
    }

    async function startModel(meta, buf) {
      stopModel();
      if (!meta || meta.tokenizer !== 'bpe' || !meta.tensors || !meta.config) {
        throw Error('این model.json مال Yazdi LM نیست');
      }
      const need = Math.max(...meta.tensors.map(t => t.dtype === 'i8' ? t.scaleOffset + 4 * t.shape[0] : t.offset + 4 * t.shape.reduce((a, b) => a * b, 1)));
      if (buf.byteLength !== need) throw Error('model.bin با model.json نمی‌خواند (ناقص است یا مال اجرای دیگری)');
      lm.w = new Worker('llm-worker.js');
      lm.w.onmessage = e => {
        const d = e.data, x = lm.p[d.id]; if (!x) return;
        if (d.partial !== undefined) return x.onPartial && x.onPartial(d.partial);
        delete lm.p[d.id];
        d.error ? x.no(Error(d.error)) : x.ok(d);
      };
      lm.w.onerror = () => { stopModel(); lm.msg = 'اجرای مدل ناموفق بود'; notify(); };
      const maxCtx = getContextBudget();
      const loaded = await call({ cmd: 'load', meta, buf, maxCtx });
      lm.nativeCtx = loaded.nativeCtx || meta.config.ctx;
      lm.effectiveCtx = loaded.effectiveCtx || maxCtx;
      lm.ready = true; lm.msg = '';
      notify();
    }

    async function startMini() {
      const get = async f => { const r = await fetch(f); if (!r.ok) throw Error(f + ' ' + r.status); return r; };
      const meta = await (await get('alireza-yazdi-mini.json')).json();
      await startModel(meta, await (await get('alireza-yazdi-mini.bin')).arrayBuffer());
      lm.mini = true;
      notify();
    }

    async function init() {
      try {
        const v = await db('readonly', s => s.get('model'));
        if (v) return await startModel(JSON.parse(await v.json.text()), await v.bin.arrayBuffer());
      } catch { stopModel(); }
      try { await startMini(); } catch { lm.msg = 'فایل‌های مدل پیدا نشد'; notify(); }
    }

    async function saveCustomModel(jsonFile, binFile) {
      const meta = JSON.parse(await jsonFile.text()), buf = await binFile.arrayBuffer();
      await startModel(meta, buf);
      await db('readwrite', s => s.put({ json: jsonFile, bin: binFile }, 'model'));
    }

    async function removeCustomModel() {
      stopModel();
      try { await db('readwrite', s => s.delete('model')); } catch {}
      notify();
      await startMini().catch(() => {});
    }

    // بسته‌بندی هوشمند چند منبع در بودجه کانتکست بلند (>384)
    function packContext(q, { sources = [], summary = '', maxChars = null } = {}) {
      const budgetTokens = getContextBudget();
      const charBudget = maxChars || Math.max(900, Math.floor(budgetTokens * 3.1));
      const parts = [];
      let used = 0;
      if (summary) {
        const s = 'خلاصهٔ گفتگو: ' + summary.slice(0, Math.min(500, Math.floor(charBudget * 0.25)));
        parts.push(s); used += s.length;
      }
      const rem = Math.max(250, charBudget - used);
      const cleanSources = sources.filter(x => x && (x.text || x.quote));
      if (cleanSources.length) {
        const per = Math.max(200, Math.floor(rem / cleanSources.length));
        cleanSources.forEach((src, i) => {
          const title = src.name || src.title || src.sourceName || `منبع ${i + 1}`;
          const body = String(src.text || src.quote || '').trim().slice(0, per);
          if (body) parts.push(`[${i + 1} · ${title}] ${body}`);
        });
      }
      return { packed: parts.join('\n\n'), sourceCount: cleanSources.length, budgetTokens, charBudget };
    }

    async function generateLocal(q, src, mem, onPartial, opts = {}) {
      const budget = getContextBudget();
      const packed = opts.sources ? packContext(q, { sources: opts.sources, summary: opts.summary || '' }) : null;
      const sourceText = packed?.packed || src || '';
      const prompt = (sourceText ? 'منبع: ' + sourceText + '\n' : '') + 'پرسش: ' + q + '\nپاسخ:';
      const maxNew = Math.min(opts.max || 220, Math.max(140, Math.floor(budget * 0.22)));
      const lam = mem ? getLam() : 0;
      const r = await call({ cmd: 'gen', prompt, max: maxNew, temp: mem ? 0 : 0.6, mem: mem || '', lam, maxCtx: budget }, onPartial);
      const ci = r.contextInfo;
      const ctxNote = ci ? `کانتکست فعال: ${ci.effectiveCtx} توکن (بومی ${ci.nativeCtx} · حالت: ${ci.mode === 'native' ? 'مستقیم' : 'درون‌یابی + پنجرهٔ لغزنده'})` : `کانتکست فعال: ${budget} توکن`;
      return {
        text: r.text || 'مدل جوابی تولید نکرد.',
        src: 'مدل خودم',
        contextInfo: ci,
        steps: [sourceText ? `بازیابی ${packed ? packed.sourceCount + ' ' : ''}منبع` : 'بدون منبع', ctxNote, 'تولید روی همین دستگاه با model.bin']
      };
    }

    async function generateRemote(last, recentTurns = []) {
      const cfg = getConfig();
      if (!cfg.url || !cfg.model) throw Error('مدل بزرگ تنظیم نشده است');
      const c = new AbortController(), t = setTimeout(() => c.abort(), 45000);
      try {
        const h = { 'Content-Type': 'application/json' };
        if (cfg.key) h.Authorization = 'Bearer ' + cfg.key;
        const msgs = [
          { role: 'system', content: 'تو Alireza Yazdi LM هستی. فارسی، دقیق، ساختارمند، مستند به منبع و صادق جواب بده.' },
          ...recentTurns.slice(-16),
          ...(last ? [{ role: 'user', content: last }] : [])
        ];
        const r = await fetch(cfg.url.replace(/\/+$/, '') + '/chat/completions', {
          method: 'POST', headers: h, signal: c.signal,
          body: JSON.stringify({ model: cfg.model, messages: msgs })
        });
        if (!r.ok) throw Error('خطای ' + r.status);
        const text = (await r.json()).choices?.[0]?.message?.content;
        if (!text) throw Error('پاسخ خالی');
        return { text, src: cfg.model, steps: ['ارسال به مدل بزرگ', `سقف تاریخچه: ${recentTurns.length} پیام`] };
      } finally { clearTimeout(t); }
    }

    function getStatus() {
      const cfg = getConfig();
      const modeText = lm.ready
        ? (isOnlyLocal() ? 'مدل خودم' : 'مدل خودم + اطلس')
        : cfg.url && cfg.model
          ? 'موتور داخلی + ' + cfg.model
          : 'موتور داخلی · آفلاین';
      const modelLabel = lm.ready
        ? (lm.mini ? `مدل کوچک داخلی ✅ (کانتکست ${lm.effectiveCtx})` : `model.bin خودت ✅ (کانتکست ${lm.effectiveCtx})`)
        : lm.msg || 'وصل نیست';
      return {
        ready: lm.ready, mini: lm.mini, nativeCtx: lm.nativeCtx,
        effectiveCtx: lm.effectiveCtx, modeText, modelLabel,
        hasVision: !!(cfg.vision && cfg.url && cfg.model),
        hasRemote: !!(cfg.url && cfg.model),
        cfg
      };
    }

    return {
      init, startModel, startMini, stopModel, saveCustomModel, removeCustomModel,
      generateLocal, generateRemote, packContext,
      getContextBudget, setContextBudget, getConfig, setConfig,
      isOnlyLocal, setOnlyLocal, getLam, setLam, getStatus
    };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ModelManager = api;
})(typeof window !== 'undefined' ? window : globalThis);
