/* ذخیره‌ی منابع در IndexedDB و پنجره‌ی مدیریت */
(() => {
  const $ = id => document.getElementById(id);
  const db = fn => new Promise((ok, no) => {
    const o = indexedDB.open('aylm-sources', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('d', { keyPath: 'id' });
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction('d', 'readwrite'), r = fn(t.objectStore('d')); t.oncomplete = () => { o.result.close(); ok(r.result); }; t.onerror = () => no(t.error); };
  });
  let docs = [];
  const say = m => $('smsg').textContent = m;
  function draw() {
    SOURCES.set(docs); const box = $('slist'); box.textContent = '';
    for (const d of docs) {
      const row = document.createElement('div'), t = document.createElement('span'), b = document.createElement('button');
      row.className = 'litem'; t.textContent = `${d.name} · ${d.cat} · ${d.chunks.length} تکه`; b.type = 'button'; b.textContent = 'حذف';
      b.onclick = async () => { if (!confirm('منبع حذف شود؟\n' + d.name)) return; docs = docs.filter(x => x !== d); draw(); await db(s => s.delete(d.id)).catch(() => say('حذف ذخیره نشد')); };
      row.append(t, b); box.appendChild(row);
    }
  }
  async function add(name, text, json) {
    const d = SOURCES.make(name, $('scat').value, text, json);
    if (!d.chunks.length) throw Error('متنی پیدا نشد');
    docs.push(d); draw();
    try { await db(s => s.put(d)); say(`افزوده شد: ${name}\nنمونه‌ی متن خوانده‌شده: ${d.chunks[0].slice(0, 120)}…`); }
    catch { say('افزوده شد، ولی مرورگر اجازه‌ی ذخیره نداد.'); }
  }
  window.addSource = add;
  window.keepSource = async (name, text) => {   // پیوست گفتگو ← منبع ماندگار
    if (docs.some(d => d.name === name)) return false;
    const d = SOURCES.make(name, 'عمومی', text); if (!d.chunks.length) return false;
    docs.push(d); draw(); await db(s => s.put(d)); return true;
  };
  async function pdfText(file) {
    const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
    const pdfjs = await import(base + 'pdf.min.mjs').catch(() => { throw Error('کتابخانه‌ی PDF دانلود نشد؛ اینترنت یا VPN را بررسی کن'); });
    pdfjs.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise, pages = [];
    for (let i = 1; i <= doc.numPages; i++) { say(`خواندن صفحه ${i} از ${doc.numPages}…`); const c = await (await doc.getPage(i)).getTextContent(); pages.push(c.items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join('')); }
    return pages.join('\n\n').normalize('NFKC');
  }
  SOURCES.pdfText = pdfText;
  $('sadd').onclick = async () => {
    const v = $('stext').value.trim(); if (!v) return say('اول متن را بنویس.');
    try { await add($('sname').value.trim() || v.slice(0, 30), v); $('stext').value = $('sname').value = ''; } catch (e) { say(e.message); }
  };
  $('sfile').onchange = async e => {
    for (const f of [...e.target.files]) {
      try {
        const cap = /\.pdf$/i.test(f.name) ? 80 : 20;
        if (f.size > cap * 1e6) throw Error('فایل بزرگ‌تر از ' + cap + ' مگابایت است');
        if (f.type.startsWith('image/')) {
          say('خواندن متن تصویر… (بار اول کمی طول می‌کشد)');
          await add(f.name, await ATTACH.ocr(f, p => say('خواندن متن تصویر: ' + p + '٪')));
        } else if (/\.pdf$/i.test(f.name)) {
          const t = await pdfText(f);
          if (t.trim().length > 200) await add(f.name, t);
          else { await BOOK.ready; await BOOK.add(f, say); } // اسکن: صفحه‌به‌صفحه در بخش «کتاب»
        } else if (/\.html?$/i.test(f.name)) await add(f.name, SOURCES.htmlText(await f.text()));
        else await add(f.name, await f.text(), /\.jsonl?$/i.test(f.name));
      } catch (x) { say(f.name + ': ' + x.message); }
    }
    e.target.value = '';
  };
  $('smath').onclick = async () => {
    if (docs.some(d => d.name === 'جزوه پایه ریاضی')) return say('قبلاً افزوده شده.');
    try { const r = await fetch('math-notes.json'); if (!r.ok) throw Error('math-notes.json پیدا نشد'); $('scat').value = 'ریاضی'; await add('جزوه پایه ریاضی', await r.text(), true); } catch (e) { say(e.message); }
  };
  db(s => s.getAll()).then(v => { docs = v || []; draw(); }).catch(() => {});
})();
