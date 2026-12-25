/* مترجم سند: کتاب، مقاله، پروپوزال و پایان‌نامه — پاراگراف‌به‌پاراگراف، ذخیره‌ی هر قدم، ادامه از همان‌جا، خروجی HTML و Word */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const T = node ? require('./translator.js') : root.Translator;
  const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const en = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const tidy = q => en(q).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/[؟?!.]+\s*$/, '').replace(/\s+/g, ' ').trim();

  /* ---- فهم دستور ---- */
  const DOC = '(?:کتاب|فایل|مقاله|پروپوزال|پایان نامه|جزوه|سند|متن)';
  const LANG = '(?: (?:به )?(?:زبان )?(فارسی|انگلیسی))?';
  const DO = '(?: (?:کن|کنید|بده))?';
  const START = [
    new RegExp(`^(?:لطفا )?ترجمه(?: ی)? کامل(?: (?:این )?${DOC}(?: (\\d+))?)?${LANG}${DO}$`),
    new RegExp(`^(?:لطفا )?ترجمه(?: ی)? (?:این )?${DOC}(?: (\\d+))?${LANG}${DO}$`),
    new RegExp(`^(?:لطفا )?(?:این )?(?:کل )?(?:${DOC}(?: (\\d+))? )?(?:را |رو )?(?:به طور |به صورت )?(?:کامل )?(?:به (?:زبان )?(فارسی|انگلیسی) )?ترجمه(?: کامل)? ?(?:کن|کنید)$`)
  ];
  function parse(q) {
    const s = tidy(q);
    let m;
    if (/^توقف ترجمه$/.test(s)) return { cmd: 'stop' };
    if (/^ادامه(?: ی)? ترجمه$/.test(s)) return { cmd: 'resume' };
    if (/^وضعیت ترجمه$/.test(s)) return { cmd: 'status' };
    if (/^دانلود(?: ی)? ترجمه(?: (?:ورد|word|دو زبانه))?$/i.test(s)) return { cmd: 'download' };
    if ((m = /^ترجمه(?: ی)? صفحه ?(\d+)$/.exec(s))) return { cmd: 'page', n: +m[1] };
    if ((m = /^ایمیل ترجمه ?: ?(\S+@\S+\.\S+)$/.exec(s))) return { cmd: 'email', email: m[1] };
    if (/^حذف ایمیل ترجمه$/.test(s)) return { cmd: 'email', email: '' };
    for (const re of START) if ((m = re.exec(s))) {
      const id = m.slice(1).find(x => /^\d+$/.test(x || '')), lang = m.slice(1).find(x => x === 'فارسی' || x === 'انگلیسی');
      return { cmd: 'start', id: id ? +id : null, to: lang ? (lang === 'فارسی' ? 'fa' : 'en') : null };
    }
    return null;
  }

  /* ---- سطرهای بریده‌ی PDF ← پاراگراف ---- */
  function paragraphs(text) {
    const lines = String(text).split('\n').map(x => x.replace(/[ \t]+/g, ' ').trim());
    const lens = lines.map(x => x.length).filter(Boolean).sort((a, b) => a - b), wide = lens[Math.floor(lens.length * 0.8)] || 0;
    const out = [];
    let prev = '';
    for (const l of lines) {
      if (!l) { prev = ''; continue; }
      const item = /^([•▪●■◦*–-]\s|\(?\d{1,2}[.)]\s|\[\d+\]|\d+(\.\d+)+\s|[۰-۹]+[.)-]\s)/.test(l);
      const ended = /[.!?؟:۔]["»”)]?$/.test(prev);
      if (!prev || item || (ended && prev.length < wide * 0.85) || prev.length < wide * 0.5) out.push(l);
      else {
        const last = out.length - 1;
        out[last] = /[a-z]-$/.test(out[last]) && /^[a-z]/.test(l) ? out[last].slice(0, -1) + l : out[last] + ' ' + l;
      }
      prev = l;
    }
    return out;
  }
  /* مرجع‌ها، نشانی‌ها و سطرهای بدون حرف ترجمه نمی‌شوند */
  const keep = p => !/\p{L}{2}/u.test(p) || /^(https?:\/\/|doi:)\S+$/i.test(p) || (/^(\[\d+\]|[A-Z][\w'-]+, [A-Z]\.)/.test(p) && /\b(19|20)\d{2}\b/.test(p));
  const detect = t => (t.match(/[a-z]/gi) || []).length > (t.match(/[\u0600-\u06ff]/g) || []).length ? 'en' : 'fa';

  const complete = (job, n) => job.done[n]?.full;
  const count = job => Object.values(job.done).filter(p => p.full).length;

  /* یک صفحه؛ one(text) ترجمه‌ی یک تکه. هر پاراگراف جدا ذخیره می‌شود تا با قطع شدن، دوباره‌کاری نشود */
  async function page(job, n, text, one, save, halted) {
    const ps = paragraphs(text), rec = job.done[n] || (job.done[n] = { rows: [], full: false });
    for (let i = rec.rows.length; i < ps.length; i++) {
      if (halted()) return false;
      const p = ps[i];
      let tr = p;
      if (!keep(p)) { const parts = []; for (const c of T.chunk(p)) parts.push(await one(c)); tr = parts.join(' '); }
      rec.rows.push([p, tr]);
      await save(job);
    }
    rec.full = true;
    await save(job);
    return true;
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function html(job, both) {
    const dir = l => l === 'fa' ? 'rtl' : 'ltr';
    const body = Object.keys(job.done).map(Number).sort((a, b) => a - b).map(n =>
      `<h3>${job.to === 'fa' ? 'صفحه ' + fa(n) : 'Page ' + n}</h3>` + job.done[n].rows.map(([s, t]) =>
        `<p dir="${dir(s === t ? job.from : job.to)}">${esc(t)}</p>` + (both && s !== t ? `<p class="src" dir="${dir(job.from)}">${esc(s)}</p>` : '')).join('')).join('\n');
    const part = count(job) < job.total ? `<p><b>ترجمه‌ی ناتمام: ${fa(count(job))} از ${fa(job.total)} صفحه</b></p>` : '';
    return `<!doctype html><html lang="${job.to}" dir="${dir(job.to)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(job.name)}</title><style>body{font-family:Vazirmatn,Tahoma,sans-serif;line-height:2;max-width:46em;margin:auto;padding:16px}p{text-align:justify}.src{color:#777;font-size:.85em}h3{border-bottom:1px solid #ccc;font-size:1em;color:#555}</style></head><body><h1 dir="auto">${esc(job.name)}</h1><p>ترجمه‌ی ماشینی — پیش از استفاده بازبینی شود.</p>${part}\n${body}</body></html>`;
  }

  if (node) return void (module.exports = { parse, paragraphs, keep, page, html, detect });

  /* ---- مرورگر ---- */
  const tx = (mode, fn) => new Promise((ok, no) => {
    const o = indexedDB.open('aylm-tr', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('jobs', { keyPath: 'id' });
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction('jobs', mode), r = fn(t.objectStore('jobs')); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onabort = t.onerror = () => { o.result.close(); no(t.error); }; };
  });
  const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  function create({ models, notify, progress }) {
    let jobs = [], running = null, stop = false;
    const ready = tx('readonly', s => s.getAll()).then(x => { jobs = x; }).catch(() => {});
    const save = j => tx('readwrite', s => s.put(j)).catch(() => {});
    const current = () => jobs.find(j => j.id === +get('aylm.tr.job')) || jobs[jobs.length - 1] || null;
    const line = j => `«${j.name}»: ${fa(count(j))} از ${fa(j.total)} صفحه ترجمه شده`;
    const reply = (text, extra) => ({ text, src: 'مترجم', steps: ['مترجم سند'], ...extra });

    async function source(job, n) {
      if (job.pages) return job.pages[n - 1];
      await BOOK.ready;
      const b = BOOK.info(job.book);
      if (!b || b.name !== job.name || b.size !== job.size) throw Error('این فایل دیگر در کتابخانه نیست؛ دوباره پیوستش کن.');
      for (;;) {
        const t = BOOK.pageText(job.book, n);
        if (t !== undefined) return t;
        if (!BOOK.busy()) throw Error('خواندن کتاب متوقف است. اول بنویس: ادامه کتاب ، بعد: ادامه ترجمه');
        if (stop) return undefined;
        await new Promise(r => setTimeout(r, 1500));
      }
    }

    function engine(job) {
      const email = get('aylm.tr.email');
      const local = c => T.one(c, job.from, job.to, email);
      if (!models.getStatus().hasRemote) return local;
      const name = { fa: 'فارسی روان و دقیق دانشگاهی', en: 'fluent academic English' }[job.to];
      return async c => (await models.generateRemote(`متن زیر را به ${name} ترجمه کن. فقط ترجمه را بنویس، چیزی کم یا اضافه نکن.\n\n${c}`)).text.trim();
    }

    async function run(job) {
      if (running) return;
      running = job; stop = false;
      let lock = null;
      try { lock = await navigator.wakeLock?.request('screen'); } catch {}
      try {
        const one = engine(job);
        for (let n = 1; n <= job.total && !stop; n++) {
          if (complete(job, n)) continue;
          progress(`🌐 ترجمه‌ی صفحه‌ی ${fa(n)} از ${fa(job.total)} — ${job.name}\nصفحه را باز نگه دار.`);
          const text = await source(job, n);
          if (text === undefined || !(await page(job, n, text, one, save, () => stop))) break;
        }
        if (count(job) === job.total) notify(reply('✅ ترجمه کامل شد. ' + line(job), { dl: job.id }));
        else notify(reply('⏸ ' + line(job) + '\nبرای ادامه بنویس: ادامه ترجمه', { dl: job.id }));
      } catch (e) {
        const why = e.quota ? 'سهمیه‌ی رایگان امروز سرویس ترجمه تمام شد. فردا بنویس: ادامه ترجمه' + (get('aylm.tr.email') ? '' : '\nبرای سهمیه‌ی ده‌برابر بنویس: ایمیل ترجمه: نشانی-ایمیل-خودت') : 'ترجمه متوقف شد: ' + e.message + '\nبرای ادامه بنویس: ادامه ترجمه';
        notify(reply(why + '\n' + line(job), count(job) || Object.keys(job.done).length ? { dl: job.id } : {}));
      } finally { running = null; lock?.release(); }
    }

    function begin(meta, sample, to) {
      const from = detect(sample), target = to && to !== from ? to : from === 'fa' ? 'en' : 'fa';
      let job = jobs.find(j => j.name === meta.name && j.size === meta.size && j.to === target);
      if (!job) { job = { id: jobs.reduce((m, j) => Math.max(m, j.id), 0) + 1, ...meta, from, to: target, done: {} }; jobs.push(job); save(job); }
      set('aylm.tr.job', job.id);
      if (running && running !== job) return reply(`اول ترجمه‌ی «${running.name}» تمام یا متوقف شود (توقف ترجمه)، بعد دوباره بنویس.`);
      if (count(job) === job.total) return reply('این فایل قبلاً کامل ترجمه شده. ' + line(job), { dl: job.id });
      run(job);
      const via = models.getStatus().hasRemote ? models.getStatus().cfg.model : 'MyMemory';
      return reply(`ترجمه‌ی «${job.name}» (${fa(job.total)} صفحه) شروع شد و هر پاراگراف ذخیره می‌شود.\nمتن فایل برای ترجمه به ${via} فرستاده می‌شود.\nدستورها: وضعیت ترجمه · توقف ترجمه · ادامه ترجمه · ترجمه صفحه ۱ · دانلود ترجمه`);
    }

    async function book(id, to) {
      await BOOK.ready;
      const b = BOOK.info(id);
      if (!b) return reply(id ? 'این شماره‌ی کتاب در کتابخانه نیست. بنویس: کتاب‌ها' : 'اول فایل PDF یا متنی را پیوست کن، بعد بنویس: ترجمه کامل');
      let sample = '';
      for (let i = 0; i < 80 && !(sample = [1, 2, 3].map(n => BOOK.pageText(b.id, n) || '').join(' ').trim()); i++) await new Promise(r => setTimeout(r, 1500));
      if (!sample) return reply('هنوز متنی از فایل خوانده نشده. بنویس: ادامه کتاب ، بعد: ترجمه کامل');
      return begin({ book: b.id, name: b.name, size: b.size, total: b.total }, sample, to);
    }

    async function textFile(name, body, to) {
      await ready;
      const pages = [];
      let cur = '';
      for (const p of body.split(/\n/)) { if (cur && cur.length + p.length > 2500) pages.push(cur), cur = ''; cur += p + '\n'; }
      if (cur.trim()) pages.push(cur);
      return begin({ name, size: body.length, total: pages.length, pages }, body.slice(0, 3000), to);
    }

    async function command(c) {
      await ready;
      if (c.cmd === 'start') return book(c.id, c.to);
      if (c.cmd === 'email') { set('aylm.tr.email', c.email); return reply(c.email ? 'ایمیل ثبت شد و همراه درخواست‌های ترجمه به MyMemory فرستاده می‌شود. حالا بنویس: ادامه ترجمه' : 'ایمیل ترجمه حذف شد.'); }
      if (c.cmd === 'stop') { stop = true; return reply('ترجمه متوقف می‌شود.'); }
      const job = current();
      if (!job) return reply('هنوز ترجمه‌ای شروع نشده. بنویس: ترجمه کامل');
      if (c.cmd === 'resume') { if (running) return reply('در حال ترجمه‌ام. ' + line(running)); run(job); return reply('ادامه می‌دهم. ' + line(job)); }
      if (c.cmd === 'page') { const p = job.done[c.n]; return reply(p?.rows.length ? p.rows.map(r => r[1]).join('\n\n') : `صفحه‌ی ${fa(c.n)} هنوز ترجمه نشده.`); }
      return reply(line(job), { dl: job.id });
    }

    function download(id, kind) {
      const job = jobs.find(j => j.id === id);
      if (!job) return alert('این ترجمه دیگر در حافظه نیست.');
      const word = kind === 'word';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff', html(job, kind === 'both')], { type: word ? 'application/msword' : 'text/html' }));
      a.download = job.name.replace(/\.\w+$/, '') + '-' + job.to + (kind === 'both' ? '-bilingual' : '') + (word ? '.doc' : '.html');
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }

    return { command, book, textFile, download, ready };
  }

  root.DocTranslate = { create, parse, paragraphs };
})(typeof window !== 'undefined' ? window : globalThis);
