/* درخت دستیارها: هر گره واژه‌های خودش (با مترادف)، نفی/تضاد، زیردستیار و آزمون دارد.
   افزودن دستیار تازه: AGENTS.add('code', { id, title, words, tests })  — تا هر عمق. */
(function (root) {
  const norm = s => String(s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/آ/g, 'ا').replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const node = (id, title, words, tests = [], children = []) => ({ id, title, words, tests, children });
  // words: هر گروه = مترادف‌ها (با | جدا)
  const tree = node('root', 'مدیر', [], [], [
    node('code', 'کدنویسی', ['کد|برنامه|اسکریپت|تابع', 'بساز|طراحی|پیاده'], ['کد: مرتب سازی سریع'], [
      node('site', 'سایت ساز', ['سایت|فروشگاه|لندینگ|وبلاگ|صفحه وب|اپلیکیشن|ماشین حساب'], ['یک سایت فرش فروشی بساز']),
      node('fix', 'رفع خطا', ['رفع خطا|دیباگ|فیکس|اصلاح کد|debug|fix'], ['رفع خطا: const a = [1, 2;']),
      node('check', 'بررسی کد', ['بررسی کد|مرور کد'], ['بررسی کد: var x = 1']),
      node('algo', 'الگوریتم', ['الگوریتم|مرتب سازی|جستجو|دایکسترا|ژنتیک|pso|فیبوناچی'], ['کد: الگوریتم ژنتیک'])]),
    node('math', 'ریاضی', ['حساب|محاسبه|حاصل|چند است|چقدر'], [], [
      node('word', 'مسئله‌ی کلامی', ['مجموع اعداد|میانگین|چند حالت|هیچ کدام|هر دو'], ['مجموع اعداد 1 تا 100 چند است؟', '5 کتاب متفاوت را به چند حالت می‌توان در قفسه چید؟']),
      node('discrete', 'گسسته', ['ترکیب|جایگشت|فاکتوریل|ب م م|ک م م|پیمانه|باقیمانده|تجزیه|اشتراک|اجتماع|جدول درستی'], ['ترکیب 10 از 3', 'جدول درستی p -> p']),
      node('linear', 'جبر خطی', ['ماتریس|دترمینان|وارون|معکوس|رتبه|دستگاه'], ['دترمینان [[1,2],[3,4]]'])]),
    node('logic', 'منطق', ['منطق|استدلال|اثبات|نتیجه|ایا|اگر|هر|هیچ'], [], [
      node('prove', 'اثبات', ['ایا|نتیجه می شود|اثبات'], ['علی یا رضا مقصر است. علی مقصر نیست. آیا رضا مقصر است؟']),
      node('parse', 'تجزیه گر', ['تجزیه:|به منطق:|نهاد|گزاره'], ['تجزیه: علی کتاب را خرید'])]),
    node('language', 'زبان فارسی', ['دستور زبان|نقش کلمه|ریشه|توکن|هم معنی|متضاد|مترادف'], ['توکن: علی به دانشگاه رفت']),
    node('knowledge', 'دانش و منابع', ['تعریف|چیست|یعنی چه|کتاب|صفحه|منبع|ویکی:'], []),
    node('exam', 'آزمون', ['کدام گزینه|تست|کنکور|1)|2)|کدام است'], [])
  ]);

  // تضاد/نفی: «بدون X»، «نه X»، «X نمی‌خواهم»
  const NEG_BEFORE = /(^| )(بدون|نه|غیر از|به جز|بجز) ?$/, NEG_AFTER = /^ ?(را )?(نمی ?خواهم|نمی ?خوام|نباشد|نباشه|نکن|نساز|نده|لازم نیست)/;
  function scoreOf(n, text) {
    let score = 0; const hits = [], denied = [];
    for (const group of n.words) for (const w of group.split('|').map(norm)) {
      const at = text.indexOf(w); if (at < 0) continue;
      const after = text.slice(at + w.length), no = NEG_BEFORE.test(text.slice(0, at)) || NEG_AFTER.test(after);
      no ? (denied.push(w), score -= 2) : (hits.push(w), score += w.includes(' ') || w.includes(':') ? 3 : 2);
      break;
    }
    return { score, hits, denied };
  }
  // امتیاز هر شاخه = خودش + بهترین فرزندش
  function best(n, text) {
    const own = scoreOf(n, text), kids = n.children.map(c => best(c, text)).sort((a, b) => b.total - a.total), k = kids[0] && kids[0].total > 0 ? kids[0] : null;
    return { n, ...own, total: own.score + (k ? k.total : 0), path: [n, ...(k ? k.path : [])], denied: [...own.denied, ...kids.flatMap(x => x.denied)], hits: [...own.hits, ...(k ? k.hits : [])] };
  }
  // اگر هیچ واژه‌ای نخورد، BM25 روی نمونه‌های هر دستیار
  function similar(q) {
    const S = root.FaSearch || (typeof require === 'function' ? require('./bm25.js') : null); if (!S) return null;
    const leaves = []; walk(tree, n => n.tests.length && leaves.push(n));
    const tok = s => norm(s).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1);
    const sc = new S.BM25(leaves.map(n => [...n.tests, ...n.words].join(' ').replace(/\|/g, ' ')), tok).scores(q);
    let i = 0; sc.forEach((v, k) => { if (v > sc[i]) i = k; });
    return sc[i] > 2 ? { node: leaves[i], score: sc[i] } : null;
  }
  function route(q) {
    const text = norm(q), top = tree.children.map(c => best(c, text)).sort((a, b) => b.total - a.total)[0];
    const found = top.total > 0, denied = tree.children.flatMap(c => best(c, text).denied);
    if (!found && !denied.length) { const s = similar(q); if (s) return { ids: [s.node.id], path: s.node.title + ' (با BM25)', hits: ['شباهت ' + s.score.toFixed(1)], denied }; }
    return { ids: found ? top.path.map(x => x.id) : [], path: found ? top.path.map(x => x.title).join(' ← ') : 'گفتگوی عمومی', hits: found ? top.hits : [], denied };
  }
  // بندهای منفی از درخواست حذف می‌شوند تا دستیار اشتباه فعال نشود
  const clean = q => /^\s*(کد|رفع|بررسی)[^:]{0,12}:/.test(q) || /آیا/.test(q) ? q
    : q.split(/[،,]| ولی | اما | بلکه /).filter(p => !/(نمی[\s\u200c]?خواهم|نمی[\s\u200c]?خوام|لازم نیست|نساز)\s*$/.test(p.trim())).join('، ').trim().replace(/^(فقط|لطفا|لطفاً)\s+/, '') || q;

  const walk = (n, f, d = 0) => { f(n, d); n.children.forEach(c => walk(c, f, d + 1)); };
  const find = id => { let r = null; walk(tree, n => { if (n.id === id) r = n; }); return r; };
  function add(parent, spec) { const p = find(parent); if (!p || find(spec.id)) return false; p.children.push(node(spec.id, spec.title, spec.words, spec.tests, spec.children)); return true; }

  function command(q, solve) {
    const out = (text, step) => ({ text, steps: [step], src: 'دستیارها' });
    const t = norm(q);
    if (/^دستیار ?ها$/.test(t)) { const rows = []; walk(tree, (n, d) => rows.push('  '.repeat(d) + (d ? '└ ' : '') + n.title + (n.tests.length ? ` (${n.tests.length} آزمون)` : ''))); return out(rows.join('\n') + '\n\nمسیر: جمله ← ببین کدام دستیار انتخاب می‌شود\nآزمایش دستیارها ← اجرای زنده‌ی آزمون‌ها', 'نمایش درخت'); }
    const m = /^\s*مسیر\s*:\s*([\s\S]+)$/.exec(q);
    if (m) { const r = route(m[1]); return out(`مسیر: ${r.path}\nواژه‌های فعال‌کننده: ${r.hits.join('، ') || '—'}\nنفی‌شده‌ها: ${r.denied.join('، ') || '—'}`, 'امتیازدهی درخت'); }
    if (/^ازمایش دستیار ?ها$/.test(t)) {
      const rows = []; let ok = 0, all = 0;
      walk(tree, n => n.tests.forEach(x => { all++; const routed = route(x).ids.includes(n.id); let r = null; try { r = solve(x); } catch {} const pass = routed && !!r; ok += pass; rows.push(`${pass ? '✅' : '❌'} ${n.title}: ${x}${routed ? '' : ' (مسیر اشتباه)'}${r ? '' : ' (بی‌جواب)'}`); }));
      return out(rows.join('\n') + `\n\n${ok} از ${all} موفق. این آزمون مسیر و پاسخ‌دادن است، نه درستی کامل جواب.`, 'اجرای آزمون‌ها');
    }
    return null;
  }
  const api = { tree, route, clean, add, command };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AGENTS = api;
})(typeof window !== 'undefined' ? window : globalThis);
