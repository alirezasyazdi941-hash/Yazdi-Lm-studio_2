/* Alireza Yazdi LM — engine v1.0 (zero dependency, browser + Node) */
(function (root) {
  const FA = '۰۱۲۳۴۵۶۷۸۹', AR = '٠١٢٣٤٥٦٧٨٩';
  function norm(s) {
    return String(s || '')
      .replace(/[۰-۹]/g, d => FA.indexOf(d)).replace(/[٠-٩]/g, d => AR.indexOf(d))
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه')
      .replace(/[\u064B-\u065F\u0640]/g, '').replace(/\u200c/g, ' ').replace(/(^|\s)(ن?می)\s+/g, '$1$2')
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }
  const STOP = new Set('از به با در را که و یا این ان است هست چیست چیه چی چه برای من تو یک رو بگو لطفا درباره مورد یعنی توضیح بده هستش میشه ها های'.split(' '));
  const words = s => norm(s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(w => w && !STOP.has(w));
  function grams(s) {
    const set = new Set();
    for (const w of words(s)) { const p = ' ' + w + ' '; for (let i = 0; i < p.length - 2; i++) set.add(p.substr(i, 3)); }
    return set;
  }
  function sim(a, b) {
    const A = grams(a), B = grams(b); if (!A.size || !B.size) return 0;
    let n = 0; for (const g of A) if (B.has(g)) n++;
    return 2 * n / (A.size + B.size);
  }

  /* ---- safe math: recursive descent, no eval ---- */
  function calc(src) {
    let i = 0; const s = src.replace(/\s/g, '');
    function expr() { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], r = term(); v = o === '+' ? v + r : v - r; } return v; }
    function term() { let v = unary(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], r = unary(); if (o === '/' && r === 0) throw Error('zero'); v = o === '*' ? v * r : v / r; } return v; }
    function unary() { if (s[i] === '-') { i++; return -unary(); } return pow(); }
    function pow() { let v = atom(); if (s[i] === '^') { i++; v = Math.pow(v, unary()); } return v; }
    function atom() {
      if (s[i] === '(') { i++; const v = expr(); if (s[i++] !== ')') throw Error('paren'); return v; }
      const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) throw Error('num'); i += m[0].length; return +m[0];
    }
    const v = expr(); if (i !== s.length || !isFinite(v)) throw Error('bad'); return +v.toPrecision(12);
  }
  function tryMath(q) {
    let t = norm(q).replace(/به علاوه|بعلاوه/g, '+').replace(/منهای/g, '-').replace(/ضربدر|ضرب در|×/g, '*')
      .replace(/تقسیم بر|÷/g, '/').replace(/به توان/g, '^').replace(/٫/g, '.').replace(/[٬,]/g, '');
    let p = /(\d+(?:\.\d+)?)\s*(?:درصد|%|٪)\s*(?:از)?\s*(\d+(?:\.\d+)?)/.exec(t);
    if (p) return { text: `${p[1]}٪ از ${p[2]} می‌شود **${calc(p[1] + '*' + p[2] + '/100')}**`, steps: ['مسئله درصد است', `${p[2]} × ${p[1]} ÷ 100`] };
    t = t.replace(/حساب کن|چند میشه|چند می شود|چنده|حاصل|[=؟?]/g, '').trim();
    if (!/^[\d\s+\-*/^().]+$/.test(t) || !/\d\s*[+\-*/^]/.test(t)) return null;
    try { const v = calc(t); return { text: `جواب: **${v}**`, steps: ['عبارت ریاضی تشخیص داده شد', 'ترتیب عملیات: پرانتز، توان، ضرب و تقسیم، جمع و تفریق', `${t} = ${v}`] }; }
    catch (e) { return { text: e.message === 'zero' ? 'تقسیم بر صفر تعریف نشده است.' : 'این عبارت کامل نیست؛ پرانتزها و عملگرها را چک کن.', steps: ['محاسبه متوقف شد'] }; }
  }

  /* ---- logic: is-a chains and transitive comparison ---- */
  const REL = { 'بزرگتر': ['>', 'بزرگتر'], 'کوچکتر': ['<', 'بزرگتر'], 'بلندتر': ['>', 'بلندتر'], 'کوتاهتر': ['<', 'بلندتر'], 'سریعتر': ['>', 'سریعتر'], 'کندتر': ['<', 'سریعتر'] };
  function path(edges, a, b) {
    const Q = [[a]], seen = new Set([a]);
    while (Q.length) { const p = Q.shift(), x = p[p.length - 1];
      for (const [u, v] of edges) if (u === x) { if (v === b) return p.concat(v); if (!seen.has(v)) { seen.add(v); Q.push(p.concat(v)); } } }
    return null;
  }
  function tryLogic(q) {
    let t = norm(q).replace(/(بزرگ|کوچک|بلند|کوتاه|سریع|کند) تر/g, '$1تر');
    const parts = t.split(/[.،,؛\n!]|(?<=[؟?])| و /).map(x => x.trim()).filter(Boolean);
    const cmp = {}, isa = [], R = Object.keys(REL).join('|'); let ask = null;
    for (let c of parts) {
      const isQ = /[؟?]|^ایا/.test(c);
      c = c.replace(/[؟?]/g, '').replace(/^(ایا|اگر|پس)\s+/, '').replace(/^همه\s+/, '').trim();
      let m = new RegExp(`^(.+?) از (.+?) (${R})(?: است| هست)?$`).exec(c);
      if (m) { let [, a, b, r] = m; const [d, k] = REL[r]; if (d === '<') [a, b] = [b, a];
        if (isQ) ask = { t: 'cmp', a, b, k }; else (cmp[k] = cmp[k] || []).push([a, b]); continue; }
      m = /^(\S+) (?:یک )?(.+?)(?: است| هست| هستند|ند)$/.exec(c);
      if (m) { const a = m[1].replace(/(ها)$/, ''), b = m[2].replace(/(ها)$/, '');
        if (isQ) ask = { t: 'isa', a, b }; else isa.push([a, b]); }
    }
    if (!ask) return null;
    if (ask.t === 'cmp' && cmp[ask.k]) {
      const E = cmp[ask.k], y = path(E, ask.a, ask.b), n = path(E, ask.b, ask.a);
      const steps = E.map(e => `داده: ${e[0]} از ${e[1]} ${ask.k} است`);
      if (y && n) return { text: 'داده‌هایت با هم **تناقض** دارند.', steps };
      if (y) return { text: `**بله.** طبق تعدی: ${y.join(' ← ')}`, steps: steps.concat('قاعده تعدی: اگر A>B و B>C آنگاه A>C') };
      if (n) return { text: `**نه.** برعکسش درست است: ${n.join(' ← ')}`, steps: steps.concat('رابطه نامتقارن است') };
      return { text: '**نمی‌شود نتیجه گرفت.** بین این دو زنجیره‌ای در داده‌ها نیست.', steps };
    }
    if (ask.t === 'isa' && isa.length) {
      const p = path(isa, ask.a, ask.b), steps = isa.map(e => `مقدمه: ${e[0]} ← ${e[1]}`);
      return p ? { text: `**بله.** زنجیره استنتاج: ${p.join(' ← ')}`, steps: steps.concat('قیاس (Modus Barbara)') }
               : { text: '**از این مقدمات نتیجه نمی‌شود.** نبودِ دلیل هم به معنی «نه» نیست.', steps };
    }
    return null;
  }

  function tryDate(q) {
    if (!/امروز|تاریخ|ساعت چند/.test(norm(q)) || norm(q).length > 45) return null;
    const d = new Date(), f = (l, o) => new Intl.DateTimeFormat(l, o || { dateStyle: 'full' }).format(d);
    if (/ساعت/.test(q)) return { text: 'ساعت **' + f('fa-IR', { timeStyle: 'short' }) + '**', steps: ['خواندن ساعت دستگاه'] };
    return { text: `شمسی: **${f('fa-IR-u-ca-persian')}**\nقمری: **${f('fa-IR-u-ca-islamic-umalqura')}** (تقریبی)\nمیلادی: **${f('en-GB')}**`, steps: ['خواندن تاریخ دستگاه', 'تبدیل به سه تقویم'] };
  }

  function create(kb, store) {
    let mem = store.load() || { taught: [] };
    const save = () => store.save(mem);
    function answer(q) {
      const t = norm(q);
      let m = /^(?:یاد\s*بگیر|بخاطر بسپار|به خاطر بسپار)\s*:?\s*(.+?)\s*(?:=|➜|->)\s*(.+)$/s.exec(q.trim().replace(/\u200c/g, ' '));
      if (m) { mem.taught = mem.taught.filter(x => norm(x.q) !== norm(m[1])); mem.taught.push({ q: m[1], a: m[2] }); save();
        return { text: `یاد گرفتم ✅\nاز این به بعد به «${m[1]}» جواب می‌دهم.`, steps: ['دستور آموزش', 'ذخیره در حافظه تجربه'], src: 'تجربه' }; }
      let r;
      const X = root.SKILLS || null;
      if (X && (r = X.tools(q, mem, save))) return r;
      if ((r = tryMath(q))) return { ...r, src: 'ریاضی' };
      const NS = root.NEUROSYM || null;
      if (NS && (r = NS.solve(q))) return r;
      if ((r = tryLogic(q))) return { ...r, src: 'منطق' };
      let best = null, bs = 0, mine = false;
      for (const x of mem.taught) { const s = norm(x.q) === t ? 2 : sim(t, x.q); if (s > bs) { bs = s; best = x; mine = true; } }
      if (best && bs >= .72) return { text: best.a, steps: ['جستجو در حافظه تجربه', `نزدیک‌ترین: «${best.q}»`], src: 'تجربه' };
      if ((r = tryDate(q))) return { ...r, src: 'ترفند' };
      if (X && (r = X.story(q))) return r;
      const at = X ? X.atlas(q) : null;
      best = null; bs = 0;
      for (const e of kb) for (const k of e.k) { const s = norm(k) === t ? 2 : sim(t, k); if (s > bs) { bs = s; best = e; } }
      if (at) return at;
      if (best && bs >= .5) return { text: best.a, steps: ['نرمال‌سازی متن فارسی', 'جستجوی شباهت سه‌حرفی در دانش', `اطمینان: ${Math.min(100, Math.round(bs * 100))}٪`], src: 'دانش', score: bs };
      return { text: `این را هنوز بلد نیستم و نمی‌خواهم از خودم ببافم.\nیادم بده:\n\`یاد بگیر: ${q.trim().slice(0, 60)} = جواب\`\nیا از ⚙︎ مدل خودت (model.bin) را وصل کن.`, steps: ['ریاضی؟ نه', 'منطق؟ نه', 'حافظه و دانش؟ تطابق کافی نبود'], src: 'نمی‌دانم', unknown: true };
    }
    return { answer, get memory() { return mem; },
      importMemory(o) { if (!o || !Array.isArray(o.taught)) throw Error('format');
        mem = { taught: o.taught.filter(x => x && typeof x.q === 'string' && typeof x.a === 'string'), tools: {} };
        for (const [n, t] of Object.entries(o.tools || {})) if (n !== '__proto__' && t && Array.isArray(t.p) && t.p.every(x => typeof x === 'string') && typeof t.b === 'string') mem.tools[n] = { p: t.p, b: t.b, v: +t.v || 1 }; save(); },
      clear() { mem = { taught: [] }; save(); } };
  }
  const api = { create, norm, calc, sim, tryMath, tryLogic };
  root.AYLM = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
