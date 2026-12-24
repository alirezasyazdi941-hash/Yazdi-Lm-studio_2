/* پیوست‌ها: انتخاب، پیش‌نمایش، خواندن فایل و OCR بهبودیافته برای فارسی و فرمول (پیش‌پردازش تطبیقی + تلاش مجدد با آستانه‌گذاری) */
(() => {
  const $ = id => document.getElementById(id);
  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
  let items = [], worker = null, onProgress = null;

  const kindOf = f => f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : f.type.startsWith('audio/') ? 'audio' : 'file';
  const ICON = { video: '🎬', audio: '🎵', file: '📄' };

  function draw() {
    const tray = $('tray'); tray.textContent = ''; tray.hidden = !items.length;
    items.forEach(it => {
      const d = document.createElement('div'), x = document.createElement('button');
      d.className = 'att';
      if (it.kind === 'image') { const i = new Image(); i.src = it.url; i.alt = it.file.name; d.appendChild(i); }
      else d.textContent = ICON[it.kind] + ' ' + it.file.name;
      x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'حذف ' + it.file.name);
      x.onclick = () => { URL.revokeObjectURL(it.url); items = items.filter(y => y !== it); draw(); };
      d.appendChild(x); tray.appendChild(d);
    });
  }
  function add(files) {
    for (const file of files) {
      if (items.length >= 4) { alert('حداکثر ۴ پیوست در هر پیام'); break; }
      const cap = /\.pdf$/i.test(file.name) ? 80 : 20;
      if (file.size > cap * 1e6) { alert(file.name + ': بزرگ‌تر از ' + cap + ' مگابایت است'); continue; }
      items.push({ file, kind: kindOf(file), url: URL.createObjectURL(file) });
    }
    draw();
  }

  // بزرگ‌نمایی هوشمند برای تصاویر کم‌وضوح تا نقاط حروف فارسی (پ، چ، ژ، گ، ق، ث، ی) گم نشوند
  async function canvas(file, max, minWidth = 0) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      img.src = url;
      await img.decode().catch(() => { throw Error('این قالب تصویر باز نشد'); });
      const maxDim = Math.max(img.naturalWidth, img.naturalHeight) || 1;
      let k = Math.min(1, max / maxDim);
      if (minWidth && img.naturalWidth * k < minWidth && img.naturalWidth > 0) {
        k = Math.min(max / maxDim, minWidth / img.naturalWidth);
      }
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  const dataURL = async (file, max, q) => (await canvas(file, max)).toDataURL('image/jpeg', q);

  /* پیش‌پردازش پیشرفته تصویر برای OCR فارسی: خاکستری، وارونه‌سازی حالت شب، کشش کنتراست و آستانه‌گذاری اوتسو */
  function otsuThreshold(hist, total) {
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, maxVar = 0, threshold = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) ** 2;
      if (between > maxVar) { maxVar = between; threshold = t; }
    }
    return threshold;
  }

  function clean(c, binarize = false) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    const n = p.length / 4;
    const gray = new Uint8Array(n);
    const hist = new Uint32Array(256);
    let sum = 0;
    for (let i = 0, j = 0; i < p.length; i += 4, j++) {
      const v = Math.round(0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]);
      gray[j] = v; sum += v;
    }
    const dark = sum / n < 115;
    let lo = 255, hi = 0;
    for (let j = 0; j < n; j++) {
      const v = dark ? 255 - gray[j] : gray[j];
      gray[j] = v; hist[v]++;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    // کشش کنتراست در بازهٔ ۱٪ تا ۹۹٪ برای حذف نویز گوشه‌های اسکن
    const skip = Math.floor(n * 0.01);
    let acc = 0, p1 = lo, p99 = hi;
    for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= skip) { p1 = i; break; } }
    acc = 0;
    for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= skip) { p99 = i; break; } }
    const span = Math.max(1, p99 - p1);
    const thr = binarize ? otsuThreshold(hist, n) : -1;

    for (let i = 0, j = 0; i < p.length; i += 4, j++) {
      let v = gray[j];
      if (binarize) v = v >= thr ? 255 : 0;
      else v = Math.max(0, Math.min(255, Math.round(((v - p1) / span) * 255)));
      p[i] = p[i + 1] = p[i + 2] = v;
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  const loadTess = () => window.Tesseract ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = TESS;
    s.onload = ok; s.onerror = () => { s.remove(); no(Error('ابزار خواندن تصویر دانلود نشد؛ اینترنت یا VPN را بررسی کن')); };
    document.head.appendChild(s);
  });

  function postFix(rawText) {
    if (window.EVIDENCE?.ocrFixDeep) return window.EVIDENCE.ocrFixDeep(rawText);
    const t = window.EVIDENCE?.ocrFix ? window.EVIDENCE.ocrFix(rawText) : String(rawText || '');
    return { text: t.replace(/[\u200e\u200f]/g, '').replace(/\n{3,}/g, '\n\n').trim(), changes: [], warnings: [], qualityScore: null };
  }

  async function ocr(file, progress) {
    await loadTess(); onProgress = progress;
    if (!worker) {
      worker = Tesseract.createWorker(['fas', 'eng'], 1, {
        logger: m => m.status === 'recognizing text' && onProgress && onProgress(Math.round(m.progress * 100))
      }).then(async w => {
        try { await w.setParameters({ preserve_interword_spaces: '1' }); } catch {}
        return w;
      }).catch(e => { worker = null; throw Error('داده‌ی زبان دانلود نشد (' + (e.message || e) + ')'); });
    }
    const w = await worker;
    const base = await canvas(file, 2400, 1400);
    let r = await w.recognize(clean(base, false));
    // اگر اعتماد OCR پایین بود، یک بار با آستانه‌گذاری اوتسو دوباره می‌خوانیم و بهترین را نگه می‌داریم
    if ((r?.data?.confidence || 0) < 58) {
      const retryCanvas = await canvas(file, 2400, 1400);
      const r2 = await w.recognize(clean(retryCanvas, true));
      if ((r2?.data?.confidence || 0) > (r?.data?.confidence || 0)) r = r2;
    }
    const fixed = postFix(r?.data?.text || '');
    return fixed.text;
  }

  async function ocrDetailed(file, progress) {
    await loadTess(); onProgress = progress;
    if (!worker) {
      worker = Tesseract.createWorker(['fas', 'eng'], 1, {
        logger: m => m.status === 'recognizing text' && onProgress && onProgress(Math.round(m.progress * 100))
      }).then(async w => {
        try { await w.setParameters({ preserve_interword_spaces: '1' }); } catch {}
        return w;
      }).catch(e => { worker = null; throw Error('داده‌ی زبان دانلود نشد (' + (e.message || e) + ')'); });
    }
    const w = await worker;
    const c1 = await canvas(file, 2400, 1400);
    let r = await w.recognize(clean(c1, false));
    let retried = false;
    if ((r?.data?.confidence || 0) < 58) {
      retried = true;
      const c2 = await canvas(file, 2400, 1400);
      const r2 = await w.recognize(clean(c2, true));
      if ((r2?.data?.confidence || 0) > (r?.data?.confidence || 0)) r = r2;
    }
    const fixed = postFix(r?.data?.text || '');
    return {
      text: fixed.text,
      confidence: Math.round(r?.data?.confidence || 0),
      qualityScore: fixed.qualityScore,
      warnings: fixed.warnings,
      changes: fixed.changes,
      retried
    };
  }

  async function readFile(file) {
    if (/\.pdf$/i.test(file.name)) return (await SOURCES.pdfText(file)).trim();
    let t = await file.text();
    if (/\.html?$/i.test(file.name)) t = SOURCES.htmlText(t);
    if (/\u0000/.test(t.slice(0, 2000))) throw Error('این نوع فایل متنی نیست و خوانده نمی‌شود');
    return t.trim();
  }

  $('plus').onclick = () => { const m = $('menu'); m.hidden = !m.hidden; $('plus').setAttribute('aria-expanded', !m.hidden); };
  const closeMenu = () => { $('menu').hidden = true; $('plus').setAttribute('aria-expanded', 'false'); };
  $('menu').querySelectorAll('input').forEach(i => i.onchange = () => { add([...i.files]); i.value = ''; closeMenu(); });
  document.addEventListener('click', e => { if (!e.target.closest('#menu,#plus')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  $('inp').addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) { e.preventDefault(); add(f); } });

  window.ATTACH = {
    has: () => !!items.length,
    take() { const out = items; items = []; draw(); return out; },
    ocr, ocrDetailed, readFile, dataURL
  };
})();
