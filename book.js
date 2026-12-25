/* کتابخانه‌ی چندکتابی (شماره‌ی سریال برای هر کتاب): PDF متنی یا اسکن ← پاک‌سازی و OCR دقیق صفحه‌به‌صفحه ← IndexedDB ← پاسخ با شماره و تصویر صفحه */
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
  const cache = new WeakMap();
  function find(list, q) {
    let c = cache.get(list);
    if (!c || c.n !== list.length) cache.set(list, c = { n: list.length, ix: Q.build(list.map(p => ({ page: p.n, text: p.text }))) });
    let hits = Q.search(c.ix, q, 6);
    if (!hits.length) return [];
    if (/تعریف|یعنی چه/.test(clean(q))) hits = hits.filter(h => h.sents.join(' ').match(/تعریف|می ?نامیم|می ?گوییم|گویند|گوییم|عبارت است|نامیده/));
    if (!hits.length) return [];
    const seen = new Set();
    return hits.filter(h => h.score >= hits[0].score * .5 && !seen.has(h.page) && seen.add(h.page)).slice(0, 3);
  }
  if (typeof module !== 'undefined' && module.exports) return void (module.exports = { search, snippet, tok, definition, find });

  /* ---- مرورگر ---- */
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  const connect = () => new Promise((ok, no) => {
    const o = indexedDB.open('aylm-book', 2);
    o.onupgradeneeded = () => { for (const n of ['file', 'page', 'books', 'pages']) if (!o.result.objectStoreNames.contains(n)) o.result.createObjectStore(n); };
    o.onerror = () => no(o.error);
    o.onsuccess = () => { o.result.onversionchange = () => o.result.close(); ok(o.result); };
  });
  async function tx(stores, mode, fn) {
    const d = await connect();
    return new Promise((ok, no) => {
      const t = d.transaction(stores, mode), r = fn(n => t.objectStore(n));
      t.oncomplete = () => { d.close(); ok(r?.result); };
      t.onabort = t.onerror = () => { d.close(); no(t.error); };
    });
  }
  const pageKey = (id, n) => id + ':' + n;
  const record = b => ({ id: b.id, name: b.name, size: b.size, blob: b.blob, total: b.total });
  let books = [], current = 0, running = false, stop = false, job = null;
  const docs = new Map();
  const byId = id => books.find(b => b.id === id);
  const active = () => byId(current) || books[books.length - 1] || null;
  const select = id => { current = id; try { localStorage.setItem('aylm.book', String(id)); } catch {} };

  async function open(b) {
    if (docs.has(b.id)) return docs.get(b.id);
    const pdfjs = await import(PDFJS + 'pdf.min.mjs').catch(() => { throw Error('کتابخانه‌ی PDF دانلود نشد؛ اینترنت یا VPN را بررسی کن'); });
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: await b.blob.arrayBuffer(), isEvalSupported: false }).promise;
    docs.set(b.id, doc);
    return doc;
  }
  async function render(b, n, width) {
    const page = await (await open(b)).getPage(n), v = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
    const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
    return c;
  }
  async function image(n, id, width = 1400) {
    const b = byId(id) || (id ? null : active());
    if (!b) throw Error('این کتاب دیگر در حافظه نیست.');
    return (await render(b, n, width)).toDataURL('image/jpeg', .8);
  }

  function fixPdfText(raw) {
    let t = String(raw || '').normalize('NFKC');
    if (root.FaNorm?.fixZwnjSpacing) t = t.split('\n').map(l => root.FaNorm.fixZwnjSpacing(l)).join('\n');
    if (root.EVIDENCE?.ocrFixDeep) return root.EVIDENCE.ocrFixDeep(t).text;
    if (root.EVIDENCE?.ocrFix) return root.EVIDENCE.ocrFix(t);
    return t.trim();
  }

  async function readPage(b, n) {
    const raw = (await (await (await open(b)).getPage(n)).getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('').trim();
    const cleaned = fixPdfText(raw);
    if (cleaned.length > 80) return cleaned;
    // افزایش رزولوشن رندر اسکن به 2000px تا OCR حروف و نقاط فارسی را دقیق‌تر تشخیص دهد
    const c = await render(b, n, 2000), blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
    c.width = c.height = 1;
    return ATTACH.ocr(blob, () => {});
  }
  const line = b => `کتاب ${fa(b.id)}: «${b.name}» — ${fa(b.pages.length)} از ${fa(b.total)} صفحه خوانده شده`;
  const status = () => books.length ? books.map(line).join('\n') : 'هنوز کتابی نداده‌ای.';

  /* صف سریالی: کتاب‌های ناتمام به ترتیب شماره، یکی پس از دیگری */
  async function read(say) {
    if (running) return;
    running = true; stop = false;
    let lock = null;
    const failed = new Set();
    try { lock = await navigator.wakeLock?.request('screen'); } catch {}
    try {
      let b;
      while (!stop && (b = books.find(x => x.pages.length < x.total && !failed.has(x.id)))) {
        const done = new Set(b.pages.map(p => p.n)), t0 = Date.now();
        let count = 0, fails = 0;
        for (let n = 1; n <= b.total && !stop; n++) {
          if (done.has(n)) continue;
          try {
            const p = { book: b.id, n, text: await readPage(b, n) };
            await tx(['pages'], 'readwrite', s => s('pages').put(p, pageKey(b.id, n))).catch(() => {});
            b.pages.push(p); count++; fails = 0;
            const left = Math.ceil((Date.now() - t0) / count * (b.total - b.pages.length) / 60000);
            say(`📖 ${line(b)}\nحدود ${fa(left)} دقیقه مانده. صفحه را باز نگه دار.`);
          } catch (e) {
            if (++fails >= 3) { say('خواندن متوقف شد: ' + e.message + '\n' + line(b) + '\nبرای ادامه بنویس: ادامه کتاب'); break; }
          }
        }
        if (b.pages.length < b.total) failed.add(b.id);
        else say('✅ کتاب کامل خوانده شد. ' + line(b));
        docs.delete(b.id);
      }
      if (stop) say('⏸ ' + status() + '\nبرای ادامه بنویس: ادامه کتاب');
    } finally { running = false; lock?.release(); }
  }

  async function add(file, say) {
    await ready;
    let b = books.find(x => x.name === file.name && x.size === file.size);
    if (b) { select(b.id); say(`این فایل از قبل در کتابخانه است (کتاب ${fa(b.id)}).`); }
    else {
      b = { id: books.reduce((m, x) => Math.max(m, x.id), 0) + 1, name: file.name, size: file.size, blob: new Blob([await file.arrayBuffer()], { type: 'application/pdf' }), total: 0, pages: [] };
      b.total = (await open(b)).numPages;
      books.push(b); select(b.id);
      try { await tx(['books'], 'readwrite', s => s('books').put(record(b), b.id)); }
      catch { say('حافظه‌ی مرورگر اجازه‌ی ذخیره نداد؛ با بستن صفحه این کتاب پاک می‌شود.'); }
      navigator.storage?.persist?.();
    }
    stop = false;
    if (!running) job = read(say);
    return b.id;
  }
  /* بدون شماره: همه‌ی کتاب‌ها */
  async function remove(id) {
    await ready;
    const wasRunning = running;
    stop = true; await job;
    const gone = books.filter(b => !id || b.id === id);
    await tx(['books', 'pages'], 'readwrite', s => {
      for (const b of gone) { s('books').delete(b.id); s('pages').delete(IDBKeyRange.bound(b.id + ':', b.id + ':\uffff')); }
    });
    gone.forEach(b => docs.delete(b.id));
    books = books.filter(b => !gone.includes(b));
    return wasRunning;
  }

  function answer(q) {
    const first = active();
    let best = null;
    for (const b of [first, ...books.filter(x => x !== first).reverse()]) {
      if (!b?.pages.length) continue;
      const found = find(b.pages, q);
      if (found.length && (!best || found[0].cover > best.found[0].cover)) best = { b, found };
    }
    if (!best) return null;
    const { b, found } = best;
    const hits = found.map(h => {
      const p = b.pages.find(x => x.n === h.page);
      return p ? { n: h.page, text: p.text } : null;
    }).filter(Boolean);
    if (!hits.length) return null;
    return {
      src: 'کتاب',
      book: b.id,
      pages: hits.map(h => h.n),
      hits,
      text: `از صفحه‌ی ${fa(hits[0].n)} کتاب ${fa(b.id)} «${b.name}» (متن از روی اسکن/PDF خوانده و پاک‌سازی شده؛ فرمول‌ها را از تصویر صفحه ببین):\n\n${Q.extract(found[0])}`,
      steps: [line(b), `نیت پرسش: ${found[0].intent}`, `پوشش معنایی: ${fa(Math.round(found[0].cover * 100))}٪`]
    };
  }

  function command(q, say) {
    const s = en(q).replace(/\u200c/g, ' ').replace(/[؟?.!]/g, ' ').replace(/\s+/g, ' ').trim();
    const reply = (text, extra) => ({ text, src: 'کتاب', steps: ['دستور کتاب'], ...extra });
    const missing = id => reply(`کتاب شماره‌ی ${fa(id)} در کتابخانه نیست.\n${status()}`);
    let m;
    if (/^(توقف|ایست) کتاب$/.test(s)) { stop = true; return reply('بعد از صفحه‌ی فعلی متوقف می‌شوم.'); }
    if (/^ادامه کتاب$/.test(s)) { if (!books.length) return reply(status()); stop = false; if (!running) job = read(say); return reply('ادامه می‌دهم.\n' + status()); }
    if (/^(وضعیت کتاب(?: ها)?|(?:لیست |فهرست )?کتاب ?ها(?:ی من)?|کتابخانه|چند (?:تا )?کتاب (?:دارم|داری|هست))$/.test(s))
      return reply(books.length ? `${status()}\n\nکتاب فعال: ${fa(active().id)}` : status());
    if ((m = /^حذف کتاب (\d+)$/.exec(s))) {
      const id = +m[1], b = byId(id);
      if (!b) return missing(id);
      if (!confirm('«' + b.name + '» و متن خوانده‌شده‌اش حذف شود؟')) return reply('حذف نشد.');
      remove(id).then(wasRunning => { if (wasRunning) job = read(say); }).catch(() => say('حذف نشد؛ دوباره امتحان کن.'));
      return reply(`کتاب ${fa(id)} حذف شد.`);
    }
    if ((m = /^(?:انتخاب )?کتاب (\d+)$/.exec(s))) {
      if (!byId(+m[1])) return missing(+m[1]);
      select(+m[1]);
      return reply('کتاب فعال: ' + line(active()));
    }
    if ((m = /^(?:این )?(?:کتاب|فایل|جزوه)(?: (\d+))? (?:چند صفحه(?: (?:است|هست|دارد|داره|ه))?|تعداد صفحاتش چقدر است)$/.exec(s) || /^تعداد (?:صفحه ?های|صفحات) کتاب(?: (\d+))?(?: چند(?: تا)?(?: است)?)?$/.exec(s)) && books.length) {
      const b = m[1] ? byId(+m[1]) : active();
      return b ? reply(`کتاب ${fa(b.id)} «${b.name}» ${fa(b.total)} صفحه دارد (${fa(b.pages.length)} صفحه خوانده شده).`) : missing(+m[1]);
    }
    if ((m = /^صفحه ?(\d+)(?: (?:از )?کتاب (\d+))?$/.exec(s)) && books.length) {
      const b = m[2] ? byId(+m[2]) : active(), n = +m[1];
      if (!b) return missing(+m[2]);
      return n >= 1 && n <= b.total ? reply(`صفحه‌ی ${fa(n)} از ${fa(b.total)} — کتاب ${fa(b.id)}`, { pages: [n], book: b.id }) : reply('این شماره‌ی صفحه در فایل نیست.');
    }
    return null;
  }

  const ready = (async () => {
    // کتاب نسخه‌ی قبل (تک‌کتابی) در یک تراکنش به کتاب شماره‌ی ۱ منتقل می‌شود
    await tx(['file', 'page', 'books', 'pages'], 'readwrite', s => {
      s('file').get('book').onsuccess = e => {
        const old = e.target.result;
        if (!old) return;
        s('books').put({ id: 1, name: old.name, size: old.size, blob: old.blob, total: old.total }, 1);
        s('page').getAll().onsuccess = x => {
          x.target.result.forEach(p => s('pages').put({ ...p, book: 1 }, pageKey(1, p.n)));
          s('file').clear(); s('page').clear();
        };
      };
    });
    const saved = await tx(['books'], 'readonly', s => s('books').getAll());
    const all = await tx(['pages'], 'readonly', s => s('pages').getAll());
    books = saved.sort((a, b) => a.id - b.id).map(b => ({ ...b, pages: all.filter(p => p.book === b.id).sort((a, c) => a.n - c.n) }));
    try { current = +localStorage.getItem('aylm.book') || 0; } catch {}
  })().catch(e => console.warn('book library load failed', e));
  root.BOOK = {
    info: id => { const b = id ? byId(id) : active(); return b && { id: b.id, name: b.name, size: b.size, total: b.total }; },
    pageText: (id, n) => byId(id)?.pages.find(p => p.n === n)?.text,
    busy: () => running,
    passages: () => books.flatMap(b => b.pages.map(p => ({ name: b.name + ' صفحه ' + p.n, page: p.n, text: p.text }))), add, answer, command, image, remove, status, ready, has: () => books.length > 0 };
})(typeof window !== 'undefined' ? window : globalThis);
