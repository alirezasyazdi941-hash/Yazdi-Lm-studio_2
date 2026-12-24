/* دستیار توکنایزر: پاک‌سازی متن فارسی (به‌ویژه متن PDF) ← جداکردن کلمه‌های چسبیده ← توکن با نقش دستوری
   دستورها:  «توکن: جمله»  ،  «پاکسازی: متن» */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const Tok = node ? require('./fa-token.js') : root.FaToken;

  /* ---- ۱) پاک‌سازی نویسه‌ها ---- */
  function chars(s) {
    return String(s ?? '').normalize('NFKC')
      .replace(/[\uE000-\uF8FF\u25A0-\u25FF\u2756\u27A2\uFFFD]+/g, ' • ')      // گلوله‌های فونت PDF که مربع می‌شوند
      .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u0640\u0000-\u0008\u000B-\u001F]/g, '')
      .replace(/ي|ى/g, 'ی').replace(/ك/g, 'ک')
      .replace(/(^|\s)(ن?می)[ \t]+(?=[\u0621-\u06CC])/g, '$1$2\u200c')
      .replace(/([\u0621-\u06CC])[ \t]+(ها|های|هایی|تر|ترین)(?=$|[\s.،؛:!؟?)»])/g, '$1\u200c$2')
      .replace(/(•[ \t]*){2,}/g, '• ').replace(/[ \t]{2,}/g, ' ');
  }

  /* ---- ۲) واژگان (از درسنامه‌ها) برای شکستن کلمه‌های چسبیده ---- */
  const CORE = 'و به از در با برای را که این آن یا تا بر یک هر چند مقدار ژن انتخاب تصادفی بطور طور کوچک بزرگ اضافه کم نمائید نمایید کنید کنیم کند شود است عدد جهش ذرات الگوریتم بهینه سازی جمعیت تابع مسئله';
  let vocab = null, total = 0;
  function lexicon(extra = '') {
    if (vocab && !extra) return vocab;
    if (!vocab) vocab = new Map();
    const add = (text, n = 1) => { for (const w of chars(text).match(/[\u0621-\u06CC]+/g) || []) vocab.set(w, (vocab.get(w) || 0) + n), total += n; };
    if (!total) { add(CORE, 5); for (const c of root.CHUNKS || []) add(typeof c === 'string' ? c : c.text || c.t || c.a || ''); }
    add(extra);
    return vocab;
  }
  const SHORT = new Set('و به از در با را که تا یا هر آن کم ای'.split(' '));
  /* برنامه‌ریزی پویا: محتمل‌ترین تقسیم؛ اگر کل رشته پوشانده نشود، دست نمی‌خورد */
  function split(word) {
    const V = lexicon(), n = word.length, best = [{ s: 0, parts: [] }];
    for (let i = 1; i <= n; i++) for (let j = Math.max(0, i - 14); j < i; j++) {
      const p = word.slice(j, i), f = V.get(p);
      if (!best[j] || !f || (p.length < 3 && !SHORT.has(p) && (p.length < 2 || f < 10))) continue;
      const s = best[j].s + Math.log(f / total) - 2;
      if (!best[i] || s > best[i].s) best[i] = { s, parts: [...best[j].parts, p] };
    }
    return best[n] ? best[n].parts.join(' ') : word;
  }
  const clean = text => chars(text).replace(/[\u0621-\u06CC]{16,}/g, w => lexicon().has(w) ? w : split(w));

  /* ---- ۳) خروجی ---- */
  const tokenize = text => Tok.tokenize(clean(text));
  function report(text) {
    const t = tokenize(text), words = t.filter(x => x.type === 'واژه');
    const rows = t.map((x, i) => `${i + 1}. «${x.text}» — ${x.pos}${x.lemma !== x.text ? ' ، ریشه: ' + x.lemma : ''}${x.feats.length ? ' ، ' + x.feats.join(' ، ') : ''}`);
    return `${rows.join('\n')}\n\nتوکن: ${t.length} ، واژه: ${words.length} ، ریشهٔ یکتا: ${new Set(words.map(x => x.lemma)).size}`;
  }
  function solve(q) {
    const m = /^\s*(توکن|توکن‌ها|پاک[\s‌]?سازی)\s*:\s*([\s\S]+)$/.exec(q); if (!m) return null;
    const cleaning = !m[1].startsWith('توکن');
    return { text: cleaning ? clean(m[2]).trim() : report(m[2]), src: 'دستور زبان', steps: ['پاک‌سازی نویسه‌ها و نیم‌فاصله', 'شکستن کلمه‌های چسبیده با واژگان', ...(cleaning ? [] : ['برچسب نقش و ریشه'])] };
  }
  const api = { chars, clean, split, lexicon, tokenize, report, solve };
  if (node) module.exports = api; else root.FaTokenizer = api;
})(typeof window !== 'undefined' ? window : globalThis);
