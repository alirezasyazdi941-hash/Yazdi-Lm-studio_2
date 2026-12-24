/* منابع: متن / PDF / JSON ← تکه‌ها ← جست‌وجوی معنایی سبک ← نقل از منبع */
(function (root) {
  const Q = root.SEMANTIC || require('./semantic.js');
  const MED = /دارو|درمان|بیمار|دوز|قرص|تزریق|مصرف|تشخیص|علائم|پزشک|عفونت|فشار خون|قند خون|دیابت|سرماخوردگی|سردرد|تب /;
  let docs = [], index = null;
  function chunk(text) {
    const out = []; let cur = '';
    for (const p of text.split(/\n{2,}|(?<=[.!؟?])\s+|\n/).map(x => x.trim()).filter(Boolean)) {
      if (cur && cur.length + p.length > 550) out.push(cur), cur = '';
      cur += (cur ? '\n' : '') + p;
      while (cur.length > 900) out.push(cur.slice(0, 700)), cur = cur.slice(600);
    }
    if (cur) out.push(cur);
    return out;
  }
  function parseJSON(t) {
    let o; try { o = JSON.parse(t); } catch { o = t.split('\n').filter(x => x.trim()).map(x => JSON.parse(x)); }
    const out = [], walk = x => {
      if (typeof x === 'string') out.push(x);
      else if (Array.isArray(x)) x.forEach(walk);
      else if (x && typeof x === 'object') {
        const q = x.q || x.question || x.title || x.name, a = x.a || x.answer || x.text || x.content;
        if (typeof a === 'string') out.push(q ? q + ': ' + a : a); else Object.entries(x).forEach(([k, v]) => typeof v === 'string' ? out.push(k + ': ' + v) : walk(v));
      }
    };
    walk(o); return out;
  }
  // HTML ← متن: متن دیده‌شدنی صفحه + جمله‌های فارسیِ داخل اسکریپت‌ها (کد اجرا نمی‌شود)
  function htmlText(html) {
    const fa = s => (s.match(/[\u0600-\u06FF]/g) || []).length >= 12;
    const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', zwnj: '\u200c' };
    const strip = s => s.replace(/<\/?(p|div|br|li|tr|h[1-6]|section|article|table|ul|ol|pre)\b[^>]*>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, ' ')
      .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, parseInt(e.slice(/x/i.test(e[1]) ? 2 : 1), /x/i.test(e[1]) ? 16 : 10) || 32)) : ENT[e] ?? m);
    const inner = [];
    const body = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (_, js) => {
      for (const m of js.matchAll(/`((?:\\[\s\S]|[^`\\])*)`|"((?:\\.|[^"\\\n])*)"|'((?:\\.|[^'\\\n])*)'/g)) {
        const t = (m[1] ?? m[2] ?? m[3]).replace(/\$\{[^}]*\}/g, ' ').replace(/\\n/g, '\n').replace(/\\(['"`\\])/g, '$1');
        if (fa(t)) inner.push(strip(t));
      }
      return ' ';
    }).replace(/<(style|svg|noscript)\b[\s\S]*?<\/\1>/gi, ' ');
    const lines = [strip(body), ...inner].join('\n').split('\n').map(x => x.replace(/[ \t\r]+/g, ' ').trim()).filter(x => /\p{L}/u.test(x));
    return [...new Set(lines)].join('\n');
  }
  const make = (name, cat, text, json) => ({ id: Date.now() + '' + Math.random(), name, cat, chunks: json ? parseJSON(text).flatMap(chunk) : chunk(text) });
  function set(list) { docs = list; index = null; }
  function answer(q) {
    if (!docs.length) return null;
    if (!index) index = Q.build(docs.flatMap(d => d.chunks.map(text => ({ d, name: d.name, text }))));
    const found = Q.search(index, q, 3); if (!found.length) return null;
    const hits = found.filter(h => h.score >= found[0].score * .65).slice(0, 2);
    const med = hits.some(h => h.d.cat === 'پزشکی') || MED.test(q);
    // متن پزشکی کوتاه نمی‌شود تا هشدارها و شرط‌ها جا نیفتند
    let text = hits.map(h => `${med ? h.text : Q.extract(h)}\n— منبع: ${h.name}`).join('\n\n');
    let logic = null;
    if (!med && /^\s*آیا /.test(q) && root.REASON) logic = root.REASON.solve(hits[0].text.replace(/\.?\s*$/, '. ') + q);
    if (logic) text = logic.text + '\n\n' + text;
    if (med) text += '\n\n⚠️ این فقط نقل از منبع است، نه تشخیص یا نسخه. درستی منبع را بررسی نکرده‌ام. برای دارو و دوز با پزشک یا داروساز مشورت کنید؛ در وضعیت اورژانسی با ۱۱۵ تماس بگیرید.';
    return { text, src: 'منبع', steps: [`نیت پرسش: ${hits[0].intent}`, `پوشش معنایی: ${Math.round(hits[0].cover * 100)}٪`, ...(hits[0].fuzzy ? ['غلط تایپی یا مترادف تشخیص داده شد'] : []), 'BM25+ روی تکه‌های کوتاه، سپس استخراج جمله‌ها', ...(logic ? logic.steps : [])] };
  }
  function within(q, doc) { const keep = docs; set([doc]); try { return answer(q); } finally { set(keep); } }
  const all = () => docs.flatMap(d => d.chunks.map(text => ({ name: d.name, text })));
  const api = { htmlText, all, within, make, set, answer, chunk, parseJSON, isMedical: q => MED.test(q) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SOURCES = api;
})(typeof window !== 'undefined' ? window : globalThis);
