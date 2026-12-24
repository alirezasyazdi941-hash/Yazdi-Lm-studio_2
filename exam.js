/* حل‌کننده‌ی سؤال چهارگزینه‌ای: محاسبه ← جدول درستی ← شواهد منبع (BM25 + مجاورت) ← مدل بزرگ (اختیاری) */
(function (root) {
  const H = root.HYB || require('./hybrid.js'), M = root.MATHX || require('./mathx.js');
  const en = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const STOP = new Set(H.norm('از به با در را که و یا این آن است هست کدام گزینه زیر مورد درست نادرست صحیح غلط نیست می شود باشد برای یک تر ترین چیست عبارت جمله').split(' '));
  const tok = s => H.norm(en(s)).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').map(w => w.replace(/(هایی|های|ها|ترین)$/, '')).filter(w => w && !STOP.has(w)).map(w => H.canon(w));
  const LETTER = { 'الف': 1, 'ب': 2, 'ج': 3, 'د': 4 };

  function parse(text) {
    const qs = []; let q = null;
    const src = en(text).replace(/\s+(?=(?:[1-4]\)|(?:الف|ب|ج|د)\)) )/g, '\n');
    for (const line of src.split('\n').map(x => x.trim()).filter(Boolean)) {
      let m;
      if ((m = /^(?:پاسخ|جواب|کلید)\s*[:：]\s*(?:گزینه\s*)?([1-4])$/.exec(line)) && q) q.key = +m[1];
      else if (q && q.options.length < 4 && (m = /^(?:([1-4])|(الف|ب|ج|د))\s*[).\-]\s*(.+)$/.exec(line)) && (+m[1] || LETTER[m[2]]) === q.options.length + 1) q.options.push(m[3]);
      else if (!q || q.options.length) qs.push(q = { stem: line.replace(/^(?:تست|سوال|سؤال)?\s*\d*\s*[:.\-)]\s*/, ''), options: [] });
      else q.stem += ' ' + line;
    }
    return qs.filter(x => x.options.length >= 2);
  }
  const looksLike = t => parse(t).some(q => q.options.length === 4);

  // ۱) محاسبه‌ی دقیق
  function byMath(q) {
    const X = root.EXSOLVE || (typeof require === 'function' ? require('./exam-solvers.js') : null), x = X && X.pick(q); if (x) return x;
    const eq = /(?:هم ?ارز|معادل)\s+([pqrs!¬~()∧∨→↔&|<>\- ]+)/.exec(q.stem.replace(/\u200c/g, ' '));
    const column = f => { const r = M.solve('جدول درستی ' + f); return r ? r.text.split('\n').filter(l => l.includes('|')).join(';') : null; };
    if (eq) {
      const want = column(eq[1].trim()), same = q.options.map((o, i) => column(o) === want ? i : -1).filter(i => i >= 0);
      if (want && same.length === 1) return { pick: same[0], why: 'مقایسه‌ی جدول درستی همه‌ی گزینه‌ها' };
    }
    const r = M.solve(q.stem.replace(/(حاصل|مقدار)\s+/, '').replace(/\s*(کدام است|برابر است با|چقدر است)\s*[؟?]?$/, ''));
    const R = root.ROUTER || (typeof require === 'function' ? require('./router.js') : null);
    const alt = () => { const c = R && R.command(q.stem.replace(/کدام است|چقدر است/g, 'چقدر است')); return c && M.solve(c); };
    const got = r || M.solve(q.stem.replace(/ ماتریس/, '').replace(/\s*(کدام است|چقدر است)\s*[؟?]?$/, '')) || alt();
    if (!got) return null;
    const flat = s => en(s).replace(/\s/g, '').replace(/^[a-z]=|^دترمینان=|^رتبه=/i, '');
    const same = q.options.map((o, i) => flat(o) === flat(got.text) ? i : -1).filter(i => i >= 0);
    return same.length === 1 ? { pick: same[0], why: 'محاسبه‌ی دقیق: ' + got.text } : null;
  }

  // ۲) شواهد: BM25 در سطح تکه + امتیاز مجاورت واژه‌ها
  function indexOf(passages) {
    const docs = passages.map(p => ({ ...p, t: tok(p.text) })), df = new Map();
    for (const d of docs) for (const w of new Set(d.t)) df.set(w, (df.get(w) || 0) + 1);
    const avg = docs.reduce((a, d) => a + d.t.length, 0) / (docs.length || 1);
    const idf = w => Math.log(1 + (docs.length - (df.get(w) || 0) + .5) / ((df.get(w) || 0) + .5));
    return { docs, idf, avg };
  }
  function support(ix, stem, option) {
    const S = [...new Set(tok(stem))], O = [...new Set(tok(option))].filter(w => !S.includes(w));
    let best = { score: 0, cover: 0 };
    if (!O.length) return best;
    for (const d of ix.docs) {
      const bm = w => { const f = d.t.filter(x => x === w).length; return f ? ix.idf(w) * f * 2.2 / (f + 1.2 * (.25 + .75 * d.t.length / ix.avg)) : 0; };
      const hitO = O.filter(w => d.t.includes(w)), hitS = S.filter(w => d.t.includes(w));
      if (!hitO.length || !hitS.length) continue;
      const at = hitO.flatMap(w => d.t.map((x, i) => x === w ? i : -1).filter(i => i >= 0));
      const near = Math.max(...at.map(i => { const win = new Set(d.t.slice(Math.max(0, i - 12), i + 13)); return (hitS.filter(w => win.has(w)).length / (S.length || 1)) + hitO.filter(w => win.has(w)).length / O.length; }));
      const score = hitS.reduce((a, w) => a + bm(w), 0) + 2 * hitO.reduce((a, w) => a + bm(w), 0) * hitO.length / O.length + 3 * near;
      if (score > best.score) best = { score, cover: hitO.length / O.length, stem: hitS.length / (S.length || 1), doc: d };
    }
    return best;
  }
  function byEvidence(q, ix) {
    if (!ix.docs.length) return null;
    const negative = /نادرست|غلط|نیست|به ?جز|نمی ?(باشد|شود)/.test(q.stem);
    const s = q.options.map(o => support(ix, q.stem, o)), order = s.map((x, i) => i).sort((a, b) => s[b].score - s[a].score);
    if (negative) {        // فقط وقتی سه گزینه‌ی دیگر پشتوانه‌ی روشن دارند
      const low = order[order.length - 1];
      return order.slice(0, -1).every(i => s[i].cover >= .8) && s[low].cover < .5 ? { pick: low, conf: 'کم', why: 'تنها گزینه‌ی بی‌پشتوانه', evidence: s[order[0]].doc } : { pick: null, evidence: s[order[0]].doc };
    }
    const [a, b] = [s[order[0]], s[order[1]]], margin = a.score ? (a.score - b.score) / a.score : 0;
    if (a.cover < .6 || a.stem < .5 || margin < .12) return { pick: null, evidence: a.doc };
    return { pick: order[0], conf: margin > .35 && a.cover === 1 ? 'زیاد' : 'متوسط', why: `پشتوانه در منبع (فاصله از گزینه‌ی بعدی ${Math.round(margin * 100)}٪)`, evidence: a.doc };
  }

  async function solve(q, ix, ask) {
    const m = byMath(q); if (m) return { ...m, conf: 'قطعی' };
    const e = byEvidence(q, ix) || { pick: null };
    if (ask) try {
      const top = e.evidence ? [e.evidence, ...ix.docs.filter(d => d !== e.evidence)] : ix.docs;
      const ctx = top.map(d => ({ d, n: tok(q.stem + ' ' + q.options.join(' ')).filter(w => d.t.includes(w)).length })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 4).map(x => x.d.text.slice(0, 900)).join('\n---\n');
      const r = await ask(`سؤال چهارگزینه‌ای را حل کن. خط اول فقط «گزینه: عدد» باشد و بعد دلیل کوتاه.\nمنبع:\n${ctx || '(ندارم)'}\n\n${q.stem}\n${q.options.map((o, i) => i + 1 + ') ' + o).join('\n')}`);
      const n = /گزینه\s*[:：]?\s*([1-4])/.exec(en(r.text || ''));
      if (n) return { pick: +n[1] - 1, conf: e.pick === +n[1] - 1 ? 'زیاد' : 'متوسط', why: e.pick === +n[1] - 1 ? 'مدل بزرگ و منبع هم‌نظرند' : 'نظر مدل بزرگ؛ با منبع تأیید نشد', evidence: e.evidence };
    } catch {}
    return e;
  }

  async function run(text, passages, ask, progress) {
    const qs = parse(text), ix = indexOf(passages); if (!qs.length) return null;
    const out = []; let right = 0, wrong = 0, skip = 0, keyed = 0;
    for (const [i, q] of qs.entries()) {
      progress?.(`سؤال ${i + 1} از ${qs.length}…`);
      const r = await solve(q, ix, ask);
      let line = `${i + 1}) ` + (r.pick == null ? 'مطمئن نیستم' : `گزینه ${r.pick + 1}: ${q.options[r.pick]}\n   اطمینان: ${r.conf} · ${r.why}`);
      if (r.evidence) line += `\n   منبع: ${r.evidence.name} — «${r.evidence.text.slice(0, 160)}…»`;
      if (q.key) { keyed++; r.pick == null ? skip++ : r.pick === q.key - 1 ? right++ : wrong++; if (r.pick != null) line += r.pick === q.key - 1 ? ' ✅' : ` ❌ (کلید: ${q.key})`; }
      out.push(line);
    }
    if (keyed) out.push(`نتیجه با کلید: ${right} درست، ${wrong} غلط، ${skip} بی‌جواب از ${keyed}\nدرصد کنکوری (نمره منفی): ${((right * 3 - wrong) / (keyed * 3) * 100).toFixed(1)}٪`);
    return { text: out.join('\n\n'), src: 'آزمون', steps: ['تفکیک سؤال و گزینه‌ها', 'محاسبه‌ی دقیق اگر ممکن باشد', `جست‌وجو در ${ix.docs.length} تکه منبع`, ...(ask ? ['پرسیدن از مدل بزرگ'] : [])] };
  }
  const api = { parse, looksLike, run };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EXAM = api;
})(typeof window !== 'undefined' ? window : globalThis);
