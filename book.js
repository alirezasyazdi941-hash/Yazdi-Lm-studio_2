/* کتابخانه‌ی کتاب: PDF متنی یا اسکن ← پاک‌سازی و OCR دقیق صفحه‌به‌صفحه ← IndexedDB ← پاسخ با شماره و تصویر صفحه */
(function (root) {
  const S = root.FaSearch || require('./bm25.js'), H = root.HYB || require('./hybrid.js');
  const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const en = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const clean = s => H.norm(String(s).normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0654]/g, '').replace(/ة/g, 'ه').replace(/\u200c/g, ' '));
  const STOP = new Set(clean('از به با در را که و یا این آن است هست چیست چیه چی چه برای من تو یک رو بگو لطفا درباره مورد یعنی توضیح بده دهید ها های چطور چگونه آیا می شود کنم کن دارد کتاب جزوه تعریف مثال قضیه').split(' '));
  const tok = s => clean(s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').map(w => w.replace(/(هایی|های|ها)$/, '')).filter(w => w.length > 1 && !STOP.has(w));

  const EXERCISE = /(نشان دهید|ثابت کنید|تحقیق کنید|تعیین کنید|بیابید|چند .*دارد|تمرین)/;
  const DEFINES = /(^ ?تعریف|می ?نامیم|می ?گوییم|می ?گویند|نامیده می ?شود|گوییم|عبارت است از)/;
  function definition(text, q) {
    const words = [...new Set(tok(q))], lines = text.split('\n').map(x => x.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const block = lines.slice(i, i + 3).join(' '), have = new Set(tok(block));
      if (DEFINES.test(clean(lines[i])) && !EXERCISE.test(clean(block)) && words.every(w => have.has(w))) return i;
    }
    return -1;
  }
  function search(pages, q, k = 3) {
    if (/تعریف|یعنی چه/.test(clean(q))) pages = pages.filter(p => definition(p.text, q) >= 0);
    const words = [...new Set(tok(q))];
    if (!words.length || !pages.length) return [];
    const bm = new S.BM25(pages.map(p => p.text), tok).scores(q.replace(/تعریف|مثال|قضیه/g, ''));
    const kind = (clean(q).match(/تعریف|مثال|قضیه/) || [])[0];
    return pages.map((p, i) => {
      const have = new Set(tok(p.text)), cover = words.filter(w => have.has(w)).length / words.length;
      const bonus = kind && clean(p.text).includes(kind) ? .25 : 0;
      return { ...p, cover, score: cover + bm[i] / (bm[i] + 6) + bonus };
    }).filter(p => p.cover >= .6).sort((a, b) => b.score - a.score).slice(0, k);
  }
  function snippet(text, q, size = 600) {
    const lines = text.split('\n').map(x => x.trim()).filter(Boolean), words = tok(q);
    const kind = (clean(q).match(/تعریف|مثال|قضیه/) || [])[0];
    let best = 0, top = -1;
    const def = /تعریف|یعنی چه/.test(clean(q)) ? definition(text, q) : -1;
    if (def >= 0) best = def;
    else lines.forEach((l, i) => {
      const near = new Set(tok(lines.slice(i, i + 3).join(' ')));
      const s = words.filter(w => near.has(w)).length + (kind && clean(l).startsWith(kind) ? 1 : 0);
      if (s > top) top = s, best = i;
    });
    const out = lines.slice(best).join('\n');
    return out.length > size ? out.slice(0, size) + '…' : out;
  }

  const Q = root.SEMANTIC || require('./semantic.js');
  let cache = null;
  function find(list, q) {
    if (!cache || cache.list !== list || cache.n !== list.length) cache = { list, n: list.length, ix: Q.build(list.map(p => ({ page: p.n, text: p.text }))) };
    let hits = Q.search(cache.ix, q, 6);
    if (!hits.length) return [];
    if (/تعریف|یعنی چه/.test(clean(q))) hits = hits.filter(h => h.sents.join(' ').match(/تعریف|می ?نامیم|می ?گوییم|گویند|گوییم|عبارت است|نامیده/));
    if (!hits.length) return [];
    const seen = new Set();
    return hits.filter(h => h.score >= hits[0].score * .5 && !seen.has(h.page) && seen.add(h.page)).slice(0, 3);
  }
  if (typeof module !== 'undefined' && module.exports) return void (module.exports = { search, snippet, tok, definition, find });

  /* ---- مرورگر ---- */
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  const db = (store, mode, fn) => new Promise((ok, no) => {
    const o = indexedDB.open('aylm-book', 1);
    o.onupgradeneeded = () => { o.result.createObjectStore('file'); o.result.createObjectStore('page'); };
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onabort = t.onerror = () => { o.result.close(); no(t.error); }; };
  });
  let book = null, pages = [], doc = null, running = false, stop = false, job = null;

  async function open() {
    if (doc) return doc;
    const pdfjs = await import(PDFJS + 'pdf.min.mjs').catch(() => { throw Error('کتابخانه‌ی PDF دانلود نشد؛ اینترنت یا VPN را بررسی کن'); });
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
    return doc = await pdfjs.getDocument({ data: await book.blob.arrayBuffer(), isEvalSupported: false }).promise;
  }
  async function render(n, width) {
    const page = await (await open()).getPage(n), v = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
    const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    return c;
  }
  async function image(n, width = 1400) { return (await render(n, width)).toDataURL('image/jpeg', .8); }

  function fixPdfText(raw) {
    let t = String(raw || '').normalize('NFKC');
    if (root.FaNorm?.fixZwnjSpacing) t = t.split('\n').map(l => root.FaNorm.fixZwnjSpacing(l)).join('\n');
    if (root.EVIDENCE?.ocrFixDeep) return root.EVIDENCE.ocrFixDeep(t).text;
    if (root.EVIDENCE?.ocrFix) return root.EVIDENCE.ocrFix(t);
    return t.trim();
  }

  async function readPage(n) {
    const raw = (await (await (await open()).getPage(n)).getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('').trim();
    const cleaned = fixPdfText(raw);
    if (cleaned.length > 80) return cleaned;
    // افزایش رزولوشن رندر اسکن به 2000px تا OCR حروف و نقاط فارسی را دقیق‌تر تشخیص دهد
    const c = await render(n, 2000), blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
    c.width = c.height = 1;
    return ATTACH.ocr(blob, () => {});
  }
  const status = () => book ? `«${book.name}»: ${fa(pages.length)} از ${fa(book.total)} صفحه خوانده شده` : 'هنوز کتابی نداده‌ای.';

  async function read(say) {
    if (running || !book) return;
    running = true; stop = false;
    let lock = null, fails = 0;
    try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    const done = new Set(pages.map(p => p.n)), t0 = Date.now();
    let count = 0;
    try {
      for (let n = 1; n <= book.total && !stop; n++) {
        if (done.has(n)) continue;
        try {
          const p = { n, text: await readPage(n) };
          await db('page', 'readwrite', s => s.put(p, n));
          pages.push(p); count++; fails = 0;
          const left = Math.ceil((Date.now() - t0) / count * (book.total - pages.length) / 60000);
          say(`📖 ${status()}\nحدود ${fa(left)} دقیقه مانده. صفحه را باز نگه دار.`);
        } catch (e) { if (++fails >= 3) throw e; }
      }
      say((pages.length === book.total ? '✅ کتاب کامل خوانده شد. ' : '⏸ ') + status() + (pages.length < book.total ? '\nبرای ادامه بنویس: ادامه کتاب' : ''));
    } catch (e) { say('خواندن متوقف شد: ' + e.message + '\n' + status() + '\nبرای ادامه بنویس: ادامه کتاب'); }
    finally { running = false; lock?.release(); }
  }
  async function add(file, say) {
    if (running) return say('هنوز کتاب قبلی را می‌خوانم. اول بنویس: توقف کتاب');
    const same = book && book.name === file.name && book.size === file.size;
    if (!same && book && !confirm('کتاب قبلی «' + book.name + '» حذف و این فایل جایگزین شود؟')) return say('کتاب قبلی نگه داشته شد.');
    if (!same) {
      await db('page', 'readwrite', s => s.clear()); pages = []; doc = null;
      book = { name: file.name, size: file.size, blob: new Blob([await file.arrayBuffer()], { type: 'application/pdf' }), total: 0 };
      book.total = (await open()).numPages;
      try { await db('file', 'readwrite', s => s.put(book, 'book')); }
      catch { say('حافظه‌ی مرورگر اجازه‌ی ذخیره نداد؛ با بستن صفحه کتاب پاک می‌شود.'); }
      navigator.storage?.persist?.();
    }
    job = read(say);
  }
  async function remove() {
    stop = true; await job;
    await db('page', 'readwrite', s => s.clear()); await db('file', 'readwrite', s => s.clear());
    book = null; pages = []; doc = null;
  }
  function answer(q) {
    const found = find(pages, q);
    if (!found.length) return null;
    const hits = found.map(h => {
      const p = pages.find(x => x.n === h.page);
      return p ? { n: h.page, text: p.text } : null;
    }).filter(Boolean);
    if (!hits.length) return null;
    return {
      src: 'کتاب',
      pages: hits.map(h => h.n),
      hits,
      text: `از صفحه‌ی ${fa(hits[0].n)} فایل (متن از روی اسکن/PDF خوانده و پاک‌سازی شده؛ فرمول‌ها را از تصویر صفحه ببین):\n\n${Q.extract(found[0])}`,
      steps: [status(), `نیت پرسش: ${found[0].intent}`, `پوشش معنایی: ${fa(Math.round(found[0].cover * 100))}٪`]
    };
  }
  function command(q, say) {
    const s = en(q).replace(/\u200c/g, ' ').trim(), m = /^صفحه ?(\d+)$/.exec(s);
    const reply = (text, extra) => ({ text, src: 'کتاب', steps: ['دستور کتاب'], ...extra });
    if (/^(توقف|ایست) کتاب$/.test(s)) { stop = true; return reply('بعد از صفحه‌ی فعلی متوقف می‌شوم.'); }
    if (/^ادامه کتاب$/.test(s)) { if (!book) return reply(status()); job = running ? job : read(say); return reply('ادامه می‌دهم. ' + status()); }
    if (/^وضعیت کتاب$/.test(s)) return reply(status());
    if (m && book) return +m[1] >= 1 && +m[1] <= book.total ? reply(`صفحه‌ی ${fa(+m[1])} از ${fa(book.total)}`, { pages: [+m[1]] }) : reply('این شماره‌ی صفحه در فایل نیست.');
    return null;
  }
  const ready = (async () => {
    book = await db('file', 'readonly', s => s.get('book')) || null;
    if (book) pages = await db('page', 'readonly', s => s.getAll());
  })().catch(() => {});
  root.BOOK = { passages: () => pages.map(p => ({ name: (book?.name || 'کتاب') + ' صفحه ' + p.n, page: p.n, text: p.text })), add, answer, command, image, remove, status, ready, has: () => !!book };
})(typeof window !== 'undefined' ? window : globalThis);
