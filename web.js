/* دستیار اینترنتی: جست‌وجو ← خواندن صفحه ← استخراج پاسخ ← استنتاج نمادین ← ذکر منبع
   دستورها:  «وب: پرسش»  ،  «بخوان: نشانی»  ،  «استنتاج: آیا ...؟» (روی آخرین صفحه)
   متن صفحه فقط «داده» است: نقل می‌شود، اجرا نمی‌شود و دستورهای داخلش دنبال نمی‌شود. */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const get = (name, file) => node ? require(file) : root[name];
  const lazy = (name, file) => new Proxy({}, { get: (_, k) => get(name, file)[k] });   // ترتیب بارگذاری مهم نباشد
  const Q = lazy('SEMANTIC', './semantic.js'), LOGIC = lazy('LOGIC', './logic-engine.js');
  const SRC = 'اینترنت', READER = 'https://r.jina.ai/';
  let io = { fetch: (...a) => fetch(...a), allow: () => false }, page = null;   // allow: اجازهٔ واسطه
  const setup = o => { io = { ...io, ...o }; };

  /* ---- ۱) دریافت ---- */
  async function get_(url, type) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
    try { const r = await io.fetch(url, { signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw Error('خطای ' + r.status); return type === 'json' ? await r.json() : await r.text(); }
    finally { clearTimeout(t); }
  }
  async function wiki(topic, lang = 'fa') {
    const api = `https://${lang}.wikipedia.org/w/api.php?origin=*&format=json&action=query&`;
    const s = await get_(api + new URLSearchParams({ list: 'search', srsearch: topic, srlimit: 3 }), 'json');
    const out = [];
    for (const hit of s.query?.search || []) {
      const j = await get_(api + new URLSearchParams({ prop: 'extracts', explaintext: 1, titles: hit.title, redirects: 1 }), 'json');
      const p = Object.values(j.query?.pages || {})[0];
      if (p?.extract?.length > 80) out.push({ name: p.title, url: `https://${lang}.wikipedia.org/wiki/` + encodeURIComponent(p.title.replace(/ /g, '_')), text: p.extract.slice(0, 60000).replace(/^=+ *(.*?) *=+$/gm, '$1.') });
    }
    return out;
  }
  function safeURL(s) {
    let u; try { u = new URL(s); } catch { return null; }
    const h = u.hostname;
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    if (!h.includes('.') || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)|\.local$|^\[/.test(h)) return null;
    return u.href;
  }
  const strip = md => md.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[#>*\-|]+\s*/gm, '').replace(/[*_`]{1,3}/g, '').replace(/\n{3,}/g, '\n\n').trim();
  async function read(url) {
    const u = safeURL(url); if (!u) throw Error('این نشانی پذیرفته نیست (فقط صفحه‌های عمومی http/https)');
    let text = '', via = 'مستقیم';
    try {
      const raw = await get_(u);
      text = /<html|<!doctype/i.test(raw.slice(0, 500)) ? get('SOURCES', './sources.js').htmlText(raw) : raw;
    } catch {
      if (!await io.allow(u)) throw Error('این سایت اجازهٔ خواندن مستقیم نمی‌دهد و استفاده از واسطه را نپذیرفتی');
      text = strip(await get_(READER + u)); via = 'واسطهٔ r.jina.ai';
    }
    if (text.length < 80) throw Error('متن قابل خواندنی در صفحه پیدا نشد');
    return { name: new URL(u).hostname, url: u, text: text.slice(0, 60000), via };
  }

  /* ---- ۲) فهم و پاسخ ---- */
  const links = docs => [...new Map(docs.map(d => [d.url, { title: d.name, url: d.url }])).values()];
  function answerFrom(docs, q) {
    const hits = Q.search(Q.build(docs.map(d => ({ text: d.text, name: d.name, url: d.url }))), q, 3);
    if (!hits.length) return null;
    const best = hits.filter(h => h.score >= hits[0].score * .6).slice(0, 2);
    return { text: best.map(h => Q.extract(h) + '\n— ' + h.name).join('\n\n'), used: best };
  }
  /* استنتاج: از جمله‌های صفحه فقط آن‌هایی که تجزیه‌گر کامل می‌فهمد و به پرسش ربط دارند مقدمه می‌شوند */
  function infer(docs, question) {
    const want = new Set(Q.terms(question));
    const all = docs.flatMap(d => d.text.split(/(?<=[.!؟?])\s+|\n/)).map(s => s.trim()).filter(s => s.length > 6 && s.length < 140 && !/[؟?]/.test(s));
    const premises = [];
    for (let round = 0; round < 2; round++)        // دو گام: جمله‌های مستقیم، سپس حلقه‌های زنجیره
      for (const s of all) {
        if (premises.length >= 14) break;
        const t = Q.terms(s); if (premises.includes(s) || !t.some(w => want.has(w))) continue;
        if (!LOGIC.solve('به منطق: ' + s)?.text.startsWith('**ترجمه')) continue;
        premises.push(s); t.forEach(w => want.add(w));
      }
    if (!premises.length) return null;
    const r = LOGIC.solve(premises.map(s => s.replace(/[.!]+$/, '')).join('. ') + '. ' + question);
    return r && /^\*\*(بله|نه)\./.test(r.text) ? { ...r, premises } : null;
  }

  /* ---- ۳) دستورها ---- */
  const COMMAND = /^\s*(وب|جستجو در وب|جست‌وجو|اینترنت|بخوان|استنتاج)\s*:\s*([\s\S]+)$/;
  const BARE = /^\s*(https?:\/\/\S+)\s*(.*)$/;
  const match = q => COMMAND.test(q) || BARE.test(q);
  const reply = (text, steps, docs) => ({ text, steps, src: SRC, links: docs && links(docs), docs });
  const note = 'متن از اینترنت است؛ درستی آن را خودت بررسی کن.';
  async function run(input) {
    try {
      const c = COMMAND.exec(input), b = !c && BARE.exec(input);
      const cmd = c ? c[1] : 'بخوان', arg = (c ? c[2] : b[1] + ' ' + b[2]).trim();
      if (cmd === 'بخوان') {
        const [url, ...rest] = arg.split(/\s+/), doc = await read(url), question = rest.join(' ');
        page = [doc];
        const found = question && answerFrom(page, question);
        return reply(found ? found.text : `${question ? 'جواب سؤالت را پیدا نکردم. ' : ''}صفحه را خواندم. آغاز متن:\n\n${doc.text.slice(0, 500)}…\n\nحالا دربارهٔ آن بپرس، یا بنویس: استنتاج: آیا ...؟`, ['خواندن ' + doc.via, `${doc.text.length} نویسه`, note], page);
      }
      if (cmd === 'استنتاج') {
        if (!page) return reply('اول با «بخوان:» یا «وب:» یک صفحه را باز کن.', ['صفحه‌ای باز نیست']);
        const r = infer(page, arg);
        if (r) return reply(r.text.replace('از مقدمه‌ها', 'از جمله‌های همین صفحه'), [...r.premises.map(s => 'جملهٔ صفحه: ' + s), ...r.steps, note], page);
        const found = answerFrom(page, arg);
        return reply('با قطعیت نمی‌توانم نتیجه بگیرم.' + (found ? ' مرتبط‌ترین متن:\n\n' + found.text : ''), ['جمله‌های قابل تجزیه برای اثبات کافی نبود', note], page);
      }
      const topic = arg.replace(/[؟?]/g, '').replace(/^(ایا|آیا) /, '').replace(/\s+(چیست|چیه|کیست|است|کجاست)$/, '').trim();
      let docs = await wiki(topic, /[\u0600-\u06FF]/.test(topic) ? 'fa' : 'en');
      if (!docs.length) return reply('در ویکی‌پدیا چیزی پیدا نکردم. اگر نشانی صفحه را داری بنویس: بخوان: https://…', ['جست‌وجوی ویکی‌پدیا بی‌نتیجه بود']);
      page = docs;
      const proved = /^\s*(آیا|ایا) /.test(arg) && infer(docs, arg);
      const found = answerFrom(docs, arg) || { text: docs[0].text.slice(0, 500) + '…\n— ' + docs[0].name };
      return reply((proved ? proved.text.replace('از مقدمه‌ها', 'از جمله‌های صفحه') + '\n\n' : '') + found.text, ['جست‌وجو در ویکی‌پدیا', `خواندن ${docs.length} مقاله`, 'بازیابی معنایی و استخراج جمله‌ها', ...(proved ? proved.premises.map(s => 'مقدمه: ' + s) : []), note], docs);
    } catch (e) { return reply('نشد: ' + (e.name === 'AbortError' ? 'پاسخ خیلی طول کشید' : e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'ارتباط برقرار نشد؛ اینترنت یا VPN را بررسی کن' : e.message), ['درخواست اینترنتی ناموفق']); }
  }
  const api = { setup, match, run, read, wiki, infer, answerFrom, safeURL };
  if (node) module.exports = api; else root.WEB = api;
})(typeof window !== 'undefined' ? window : globalThis);
