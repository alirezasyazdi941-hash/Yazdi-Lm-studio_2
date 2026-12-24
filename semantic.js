/* معنا — بازیابی معنایی سبک و بدون مدل بیرونی:
   پاک‌سازی ← تکه‌بندی ← BM25+ با غلط‌یابی و مترادف ← امتیاز نیت (تعریف/مثال) و نزدیکی ← استخراج جمله‌های پاسخ */
(function (root) {
  const H = root.HYB || require('./hybrid.js');
  const norm = s => H.norm(String(s).normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0654]/g, '').replace(/ۀ|ة/g, 'ه')).replace(/\u200c/g, ' ');

  /* ---- واژه‌ها ---- */
  const STOP = new Set(norm('از به با در را که و یا این ان است هست هستند باشد شود می شود چیست چیه چی چه کدام چرا چطور چگونه ایا برای من ما تو یک رو بگو بده بدهید دهید لطفا درباره مورد یعنی توضیح تعریف مثال نمونه کنم کنیم کن دارد ها های').split(' '));
  const stem = w => { const s = w.replace(/(هایی|های|ها|ترین)$/, ''); return H.canon(s.length > 1 ? s : w); };
  const words = s => norm(s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean);
  const terms = s => words(s).filter(w => w.length > 1 && !STOP.has(w)).map(stem);
  // مترادف‌های رایج درس‌ها (هر سطر یک گروه)
  const GROUPS = ['رابطه نسبت', 'گراف نمودارگراف', 'راس گره', 'یال ضلع', 'تعلق عضویت', 'فازی مشکک', 'نمودار منحنی', 'الگوریتم روش', 'ماتریس ماتریکس', 'استلزام شرطی', 'گزاره قضیهگزاره', 'بهینه ساز بهینهسازی', 'ژنتیک تکاملی', 'ذرات پرندگان'].map(g => g.split(' '));
  const SYN = new Map(); GROUPS.forEach(g => g.forEach(w => SYN.set(w, g.filter(x => x !== w))));

  const gram = w => { const p = `_${w}_`, g = []; for (let i = 0; i < p.length - 2; i++) g.push(p.slice(i, i + 3)); return g; };
  function close(a, b) {   // شباهت نوشتاری: غلط تایپی
    if (a.length < 4 || Math.abs(a.length - b.length) > 2) return 0;
    const A = gram(a), B = new Set(gram(b)), d = 2 * A.filter(x => B.has(x)).length / (A.length + B.size);
    return d >= .6 ? d : oneEdit(a, b) ? .7 : 0;
  }
  function oneEdit(a, b) {   // یک حرف کم، زیاد یا اشتباه
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    const x = a.length >= b.length ? i + 1 : i, y = b.length >= a.length ? i + 1 : i;
    return a.slice(x) === b.slice(y);
  }

  /* ---- پاک‌سازی: کد صفحهٔ وب و زبالهٔ OCR ---- */
  const CODE = /(\b(const|let|var|function|return|correct|opts|fb|content|sections|label|title|quiz|labs|thesis|takeaways|num)\s*:\s*['"`\[{\d]|=>\s*[{(]|<\/?(p|div|span|br|b|i|li|ul|ol|h\d|code|pre|strong|em)\s*\/?>|\$\{)/i;
  function noisy(line) {
    if (CODE.test(line)) return true;
    const chars = line.replace(/\s/g, ''); if (chars.length < 3) return true;
    const persian = (chars.match(/[\u0600-\u06FF]/g) || []).length, symbols = (chars.match(/[^\p{L}\p{N}]/gu) || []).length;
    return symbols / chars.length > .4 && persian / chars.length < .5;
  }
  const fix = t => root.FaTokenizer ? root.FaTokenizer.clean(t) : t;   // مربع‌ها و کلمه‌های چسبیدهٔ PDF
  /* کدِ دادهٔ داخل صفحه‌های HTML (مثل بانک آزمون) ← متن خوانا؛ گزینه‌های غلط حذف می‌شوند */
  const LABEL = { q: 'پرسش: ', stem: 'پرسش: ', explain: 'توضیح: ', pros: 'مزایا: ', cons: 'معایب: ', mistakes: 'خطاهای رایج: ', suitable: 'مناسب برای: ' };
  const decode = t => !/(^|[\s{,])(q|stem|explain|pros|cons|mistakes|options|typeLabel)\s*:\s*[\['"]/.test(t) ? t : String(t)
    .replace(/\boptions\s*:\s*\[(?:\s*(['"])(?:\\.|(?!\1)[^\\])*\1\s*,?)*\s*\]?,?/g, ' ')
    .replace(/\b(id|type|typeLabel|answer|correct)\s*:\s*(?:(['"])(?:\\.|(?!\2)[^\\])*\2|\w+)\s*,?/g, ' ')
    .replace(/\b(q|stem|explain|pros|cons|mistakes|suitable)\s*:\s*\[?\s*/g, (_, k) => '\n' + LABEL[k])
    .replace(/(['"])\s*,\s*\1/g, '، ').replace(/[\[\]{}]/g, ' ').replace(/(^|[\s:])['"]+/g, '$1').replace(/['"]+(?=\s*(,|$))/gm, '').replace(/,\s*$/gm, '').replace(/ {2,}/g, ' ');
  const clean = text => decode(String(fix(text))).split(/\n|(?<=[.!؟?])\s+/).map(x => x.trim()).filter(x => x && !noisy(x)).join('\n');

  /* ---- تکه‌بندی: جمله‌ها در پنجره‌های کوتاهِ هم‌پوشان ---- */
  // متن پزشکی و فایل‌های کد دست‌نخورده می‌مانند
  const sentences = d => (d.cat === 'پزشکی' || (d.d && d.d.cat === 'پزشکی') || /\.(js|py|css)$/i.test(d.name || '') ? String(d.text) : clean(d.text)).split(/(?<=[.!؟?])\s+|\n/).map(x => x.trim()).filter(x => x.length > 1);
  function passages(docs, size = 380) {   // docs: [{text, name, page?, cat?}]
    const out = [];
    for (const d of docs) {
      const s = sentences(d);
      for (let i = 0; i < s.length;) {
        let j = i, len = 0;
        while (j < s.length && (j === i || len + s[j].length <= size)) len += s[j++].length;
        out.push({ ...d, sents: s.slice(i, j), text: s.slice(i, j).join(' ').slice(0, 900) });
        i = j >= s.length ? j : Math.max(i + 1, j - 1);
      }
    }
    return out;
  }

  /* ---- نیت پرسش ---- */
  const DEFINES = /(^ ?تعریف|عبارت است از|می ?نامیم|می ?گوییم|می ?گویند|گویند|نامیده می ?شود|گوییم|به معنای|یعنی| است که |^.{2,40} (:|به) )/;
  const EXERCISE = /(نشان دهید|ثابت کنید|تحقیق کنید|تعیین کنید|بیابید|به دست اورید|چند .{0,20}دارد ?[؟?]|کدام است|کدام گزینه|تمرین)/;
  const intentOf = q => { const t = norm(q); return /مثال|نمونه/.test(t) ? 'مثال' : /تعریف|چیست|چیه|یعنی/.test(t) ? 'تعریف' : 'عمومی'; };

  /* ---- نمایه و امتیاز BM25+ ---- */
  function build(docs) {
    const P = passages(docs), tf = [], df = new Map(); let total = 0;
    for (const p of P) {
      const t = terms(p.text), m = new Map(); t.forEach(w => m.set(w, (m.get(w) || 0) + 1));
      tf.push({ m, seq: t }); total += t.length; m.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1));
    }
    return { P, tf, df, avg: total / Math.max(1, P.length), vocab: [...df.keys()] };
  }
  /* هر واژهٔ پرسش ← واژه‌های موجود در منبع با وزن: خودش ۱ ، مترادف ۰٫۸ ، غلط تایپی ۰٫۷ */
  function expand(ix, w) {
    const out = new Map();
    if (ix.df.has(w)) out.set(w, 1);
    for (const s of SYN.get(w) || []) if (ix.df.has(s)) out.set(s, .8);
    if (!out.size) for (const v of ix.vocab) { const c = close(w, v); if (c) out.set(v, .7 * c); }
    return out;
  }
  function search(ix, query, k = 3) {
    const q = [...new Set(terms(query))], N = ix.P.length;
    if (!q.length || !N) return [];
    const alts = q.map(w => expand(ix, w)), intent = intentOf(query);
    const idf = alts.map((a, i) => { const n = a.size ? Math.max(...[...a.keys()].map(v => ix.df.get(v))) : 0; return Math.log(1 + (N - n + .5) / (n + .5)); });
    const all = idf.reduce((a, b) => a + b, 0);
    const hits = [];
    for (let i = 0; i < N; i++) {
      const { m, seq } = ix.tf[i]; let score = 0, got = 0, matched = 0;
      alts.forEach((a, j) => {
        let f = 0, weight = 0;
        for (const [v, w] of a) if (m.has(v)) f += m.get(v), weight = Math.max(weight, w);
        if (!f) return;
        matched++; got += idf[j];
        score += weight * idf[j] * (f * 2.2 / (f + 1.2 * (.25 + .75 * seq.length / ix.avg)) + .5);   // BM25+
      });
      const cover = got / all;
      if (cover < .6 || (q.length > 2 && matched < 2)) continue;
      // تعریفِ یک اصطلاح چندواژه‌ای: واژه‌ها باید نزدیک هم باشند («تابع تعلق»، نه «تابع … تعلق دارد»)
      if (intent === 'تعریف' && q.length > 1 && q.length < 5 && !together(seq, alts)) continue;
      // نزدیکی: واژه‌های پرسش کنار هم ارزش بیشتری دارند
      const at = seq.map((v, p) => [alts.findIndex(a => a.has(v)), p]).filter(x => x[0] >= 0);
      let near = 0; for (let n = 1; n < at.length; n++) if (at[n][0] !== at[n - 1][0] && at[n][1] - at[n - 1][1] <= 3) near++;
      const t = norm(ix.P[i].text), phrase = q.length > 1 && t.includes(norm(query).replace(/[؟?]/g, '').replace(/^(تعریف|مثال) | (چیست|چیه)\s*$/g, '').trim());
      let total = score * (.5 + cover) + Math.min(near, 2) + (phrase ? 1.5 : 0);
      if (ix.P[i].page != null) total *= quality(ix.P[i].text);   // فقط متن اسکن‌شده
      if (intent === 'تعریف') { if (ix.P[i].sents.some(s => defines(s, alts))) total *= 1.8; if (EXERCISE.test(t)) total *= .35; }
      if (intent === 'مثال' && /مثال/.test(t)) total *= 1.3;
      hits.push({ ...ix.P[i], score: total, cover, alts, intent, fuzzy: alts.some(a => [...a.values()].every(w => w < 1) && a.size) });
    }
    hits.sort((a, b) => b.score - a.score);
    // تنوع: تکهٔ تکراری حذف می‌شود
    const out = [];
    for (const h of hits) {
      const set = new Set(terms(h.text));
      if (out.every(o => { const s = new Set(terms(o.text)); return [...set].filter(x => s.has(x)).length / Math.min(set.size, s.size) < .7; })) out.push(h);
      if (out.length === k) break;
    }
    return out;
  }
  function together(seq, alts) {   // پنجره‌ای کوتاه که همهٔ واژه‌ها را دارد
    const span = alts.length + 2;
    for (let p = 0; p < seq.length; p++) { const win = seq.slice(p, p + span); if (alts.every(a => win.some(w => a.has(w)))) return true; }
    return false;
  }
  function quality(text) {   // نسبت تکه‌های ناخوانا (خطای اسکن)
    const w = text.split(/\s+/).filter(Boolean);
    const bad = w.filter(x => !/^[\u0600-\u06FF\u200c]{2,}[.,،؛:؟?!)»]*$/.test(x) && !/^([0-9۰-۹]+|و|[a-zA-Z]{1,12})[.,،)]*$/.test(x)).length / Math.max(1, w.length);
    return bad > .25 ? Math.max(.3, 1 - bad) : 1;
  }
  const mentions = (s, alts) => { const t = new Set(terms(s)); return alts.filter(a => [...a.keys()].some(v => t.has(v))).length; };
  const defines = (s, alts) => { const t = norm(s); return mentions(s, alts) >= Math.ceil(alts.length * .6) && DEFINES.test(t) && !EXERCISE.test(t) && !/[؟?]\s*$/.test(t); };

  /* ---- انتقال معنا: فقط جمله‌های پاسخ، به‌ترتیب متن ---- */
  function extract(hit, max = 420) {
    const s = hit.sents;
    let best = 0, top = -1;
    s.forEach((x, i) => {
      const score = mentions(x, hit.alts) + (hit.intent === 'تعریف' && defines(x, hit.alts) ? 3 : 0) + (hit.intent === 'مثال' && /مثال/.test(x) ? 2 : 0) - (EXERCISE.test(norm(x)) ? 1 : 0);
      if (score > top) top = score, best = i;
    });
    let out = s[best];
    for (let i = best + 1; i < s.length && out.length + s[i].length < max && !EXERCISE.test(norm(s[i])); i++) out += ' ' + s[i];
    return out.length > max * 1.5 ? out.slice(0, max * 1.5) + '…' : out;
  }

  const api = { norm, terms, clean, noisy, passages, build, search, extract, intentOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SEMANTIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
