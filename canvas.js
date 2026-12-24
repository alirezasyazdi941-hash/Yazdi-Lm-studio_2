/* کنواس: فایل‌های جدا و جمع‌شونده، نوشتن تدریجی، پیش‌نمایش با گزارش خطا، رفع خطا، کپی و دانلود */
(function (root) {
  let box, list, frame, reader, errors, viewTab, codeTab, fixBtn, skipBtn, art, files = [], run = 0, skip = false, current = 0;
  const $ = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const EXT = { html: 'index.html', js: 'code.js', py: 'code.py', css: 'style.css', text: 'note.txt' };

  /* ---- پیش‌نمایش: فایل‌ها در یک صفحه تک‌فایل جمع می‌شوند ---- */
  function bundle(list) {
    const find = n => list.find(f => f.name === n.replace(/^\.?\//, ''));
    const index = find('index.html') || (list.length === 1 && list[0].lang === 'html' ? list[0] : null);
    if (!index) return null;
    const done = new Set();
    const js = name => {   // وارد کردن‌ها پیش از خود ماژول قرار می‌گیرند
      const f = find(name); if (!f || done.has(name)) return ''; done.add(name);
      let before = '';
      const body = f.code.replace(/^\s*import\s+(?:[^'"]*?from\s+)?['"]\.\/([^'"]+)['"];?[ \t]*$/gm, (_, dep) => { before += js(dep); return ''; }).replace(/^export\s+(default\s+)?/gm, '');
      return before + body + '\n';
    };
    return index.code
      .replace(/<link[^>]*href=["']([^"':]+\.css)["'][^>]*>/g, (m, n) => find(n) ? `<style>${find(n).code}</style>` : m)
      .replace(/<script[^>]*src=["']([^"':]+\.js)["'][^>]*><\/script>/g, (m, n) => find(n) ? `<script type="module">${js(n.replace(/^\.?\//, ''))}</script>` : m);
  }
  const SPY = `<script>(function(){var s=function(m){parent.postMessage({canvasError:String(m)},'*')};addEventListener('error',function(e){s(e.message+(e.lineno?' (خط '+e.lineno+')':''))});addEventListener('unhandledrejection',function(e){s(e.reason&&e.reason.message||e.reason)});var c=console.error;console.error=function(){s([].join.call(arguments,' '));c.apply(console,arguments)}})();<\/script>`;
  const preview = () => { const h = bundle(files); return h && (/<head[^>]*>/i.test(h) ? h.replace(/<head[^>]*>/i, m => m + SPY) : SPY + h); };

  /* ---- دانلود: چند فایل ← zip بدون فشرده‌سازی ---- */
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function zip(list) {
    const enc = new TextEncoder(), out = [], dir = []; let at = 0;
    const rec = (size, fields) => { const b = new Uint8Array(size), v = new DataView(b.buffer); for (const [o, val, n] of fields) n === 2 ? v.setUint16(o, val, true) : v.setUint32(o, val, true); return b; };
    for (const f of list) {
      const name = enc.encode(f.name), data = enc.encode(f.code);
      const crc = (data.reduce((c, x) => CRC[(c ^ x) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
      const common = o => [[o, 20, 2], [o + 2, 0x800, 2], [o + 10, crc, 4], [o + 14, data.length, 4], [o + 18, data.length, 4], [o + 22, name.length, 2]];
      out.push(rec(30, [[0, 0x04034b50, 4], ...common(4)]), name, data);
      dir.push(rec(46, [[0, 0x02014b50, 4], [4, 20, 2], ...common(6), [42, at, 4]]), name);
      at += 30 + name.length + data.length;
    }
    const size = dir.reduce((n, x) => n + x.length, 0);
    return new Blob([...out, ...dir, rec(22, [[0, 0x06054b50, 4], [8, list.length, 2], [10, list.length, 2], [12, size, 4], [16, at, 4]])], { type: 'application/zip' });
  }
  function download() {
    const many = files.length > 1;
    const a = $('a', { href: URL.createObjectURL(many ? zip(files) : new Blob([files[0].code], { type: 'text/plain;charset=utf-8' })), download: many ? 'project.zip' : files[0].name.split('/').pop() });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  function build() {
    const btn = (text, fn) => $('button', { type: 'button', textContent: text, onclick: fn });
    const title = $('strong', { id: 'cvTitle' });
    viewTab = btn('پیش‌نمایش', () => show('view')); codeTab = btn('کد', () => show('code'));
    fixBtn = btn('🛠 رفع خطا', repair); skipBtn = btn('⏭ رد کردن', () => { skip = true; });
    const tabs = $('div', { className: 'cv-tabs' }, viewTab, codeTab,
      btn('کپی', async e => { const b = e.target; try { await navigator.clipboard.writeText(files[current].code); b.textContent = 'کپی شد ✓'; } catch { show('code'); b.textContent = 'دستی انتخاب کن'; } setTimeout(() => b.textContent = 'کپی', 1500); }),
      btn('دانلود', download), fixBtn, skipBtn);
    list = $('div', { className: 'cv-files' }); reader = $('div', { className: 'cv-read' }); errors = $('pre', { className: 'cv-errors', hidden: true });
    frame = $('iframe', { title: 'پیش‌نمایش' });
    // بدون allow-same-origin: کد پیش‌نمایش به حافظه و کلیدهای این برنامه دسترسی ندارد
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals');
    box = $('section', { id: 'canvas', hidden: true }, $('div', { className: 'cv-head' }, title, btn('✕', () => { box.hidden = true; frame.srcdoc = ''; run++; })), tabs, frame, reader, list, errors);
    document.body.append(box);
    root.addEventListener?.('message', e => {
      if (e.source !== frame.contentWindow || !e.data?.canvasError) return;
      errors.hidden = false; errors.textContent = (errors.textContent + 'خطا: ' + String(e.data.canvasError).slice(0, 300) + '\n').slice(-1500);
    });
  }
  function show(mode) {
    const text = art.lang === 'text', view = mode === 'view';
    frame.hidden = !(view && !text && preview()); reader.hidden = !(view && text); list.hidden = !(frame.hidden && reader.hidden);
    errors.hidden = true; errors.textContent = '';
    if (!frame.hidden) frame.srcdoc = preview();
    if (!reader.hidden) reader.textContent = files[0].code;
  }
  function repair() {
    const notes = [];
    files.forEach((f, i) => {
      if (!['js', 'py', 'css', 'html'].includes(f.lang) || (f.lang === 'js' && /^\s*(import|export)\b/m.test(f.code) && !errors.textContent)) return;
      const r = root.CoderFix.fix(f.code, f.lang);
      if (r.code !== f.code) { f.code = r.code; list.children[i].querySelector('textarea').value = r.code; }
      notes.push(...[...r.notes, ...r.warnings].map(n => f.name + ': ' + n));
    });
    show('code'); errors.hidden = false; errors.textContent = notes.length ? notes.join('\n') : 'خطای ساختاری قابل اصلاحی پیدا نشد.';
  }
  function panel(f, i) {
    const area = $('textarea', { spellcheck: false, dir: 'ltr', value: f.code });
    area.oninput = () => { f.code = area.value; };
    const d = $('details', {}, $('summary', {}, $('span', { textContent: f.name }), $('small', { textContent: f.code.split('\n').length + ' خط' })), area);
    d.ontoggle = () => { if (d.open) current = i; };
    return d;
  }
  /* نوشتن تدریجی: هر فایل باز می‌شود، نوشته می‌شود، بعد جمع می‌شود */
  async function type() {
    const mine = ++run; skip = false; skipBtn.hidden = false;
    const panels = [...list.children];
    panels.forEach(p => { p.hidden = true; p.open = false; });
    const total = files.reduce((n, f) => n + f.code.length, 0), step = Math.max(12, Math.ceil(total / 220));
    for (let i = 0; i < files.length && mine === run && !skip; i++) {
      const p = panels[i], area = p.querySelector('textarea'), code = files[i].code;
      p.hidden = false; p.open = true; area.readOnly = true;
      for (let n = 0; n < code.length && mine === run && !skip; n += step) {
        area.value = code.slice(0, n + step); area.scrollTop = area.scrollHeight;
        await new Promise(r => setTimeout(r, 20));
      }
      area.value = code; area.readOnly = false; area.scrollTop = 0; p.open = false;
    }
    if (mine !== run) return;
    panels.forEach((p, i) => { p.hidden = false; const a = p.querySelector('textarea'); a.value = files[i].code; a.readOnly = false; });
    skipBtn.hidden = true; panels[0].open = true;
    show(preview() ? 'view' : 'code');
  }
  function open(a, animate) {
    if (!box) build();
    run++; art = a; current = 0;
    files = (a.files || [{ name: EXT[a.lang] || 'file.txt', lang: a.lang, code: a.code }]).map(f => ({ ...f }));
    document.getElementById('cvTitle').textContent = a.title || 'کنواس';
    list.replaceChildren(...files.map(panel)); if (list.children[0]) list.children[0].open = true;
    const text = a.lang === 'text', web = !!preview();
    viewTab.hidden = !(text || web); codeTab.textContent = text ? 'ویرایش' : 'کد'; fixBtn.hidden = text; skipBtn.hidden = true;
    box.hidden = false;
    if (animate && !text) { show('code'); type(); } else show(text || web ? 'view' : 'code');
  }
  root.CANVAS = { open, bundle, zip };
})(typeof window !== 'undefined' ? window : globalThis);
