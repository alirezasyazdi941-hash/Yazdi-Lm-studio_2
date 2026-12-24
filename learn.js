/* یادگیری از متن آزاد + فهرست/ویرایش/حذف آموخته‌ها */
(function (root) {
  function make({ H, bot, saveBot }) {
    const clean = s => s.replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim();
    const key = s => H.norm(s.replace(/[؟?]/g, '')).trim();
    const taught = () => bot.memory.taught;
    function put(q, a, note) {
      const i = taught().findIndex(t => key(t.q) === key(q)), item = note ? { q, a, note: 1 } : { q, a };
      i < 0 ? taught().push(item) : taught()[i] = item; saveBot(); return true;
    }
    // یک جمله ← نوع آموخته؛ خروجی: نام نوع، یا null اگر پذیرفته نشد
    function sentence(raw) {
      const s = clean(raw).replace(/^(?:و|همچنین) /, '');
      if (!s || /[؟?]$/.test(s)) return null;
      if (/^اگر .*هم ?معنی.*متضاد/.test(s)) return 'داخلی';
      let m;
      const con = q => { const r = H.concept(q); return r && /^(ثبت شد|این دو از قبل)/.test(r.text) ? 'مفهوم' : null; };
      const pair = (re, kind) => (m = re.exec(s)) && con(`${kind}: ${m[1]} = ${m[2]}`);
      if (/^(هم ?معنی|متضاد) ?:/.test(s)) return con(s);
      if ((m = /^(\S+) ?[=:]? ?با (\S+) هم ?معنی و (?:با )?متضاد (\S+) است$/.exec(s))) { const a = con(`هم معنی: ${m[1]} = ${m[2]}`), b = con(`متضاد: ${m[1]} = ${m[3]}`); return a || b; }
      if (/^متضاد (\S+?)،? (\S+) است$/.test(s)) return pair(/^متضاد (\S+?)،? (\S+) است$/, 'متضاد');
      if (/^(\S+) (?:متضاد|مخالف) (\S+) است$/.test(s)) return pair(/^(\S+) (?:متضاد|مخالف) (\S+) است$/, 'متضاد');
      if (/^(\S+) (?:هم ?معنی|مترادف) (\S+) است$/.test(s)) return pair(/^(\S+) (?:هم ?معنی|مترادف) (\S+) است$/, 'هم معنی');
      if (/^(\S+) با (\S+) (?:هم ?معنی|مترادف) است$/.test(s)) return pair(/^(\S+) با (\S+) (?:هم ?معنی|مترادف) است$/, 'هم معنی');
      if (/تر (?:از \S+ )?(است|هست)$/.test(s)) { const r = H.scale(s); if (r && /^(ثبت شد|این رابطه از قبل)/.test(r.text)) return 'مقیاس'; if (r) return null; }
      if ((m = /^(.+?) ?(?:=|➜|->) ?(.+)$/.exec(s))) return put(m[1], m[2]) && 'پرسش و پاسخ';
      if ((m = /^(.{1,40}?) یعنی (.+)$/.exec(s))) return put(m[1], m[2]) && 'تعریف';
      return s.split(' ').length > 1 ? put(s, s, true) && 'یادداشت' : null;
    }
    function text(t) {
      const count = {}, bad = [];
      for (const part of t.split(/\n+|[!؛]+|\.(?!\d)|(?<=[؟?])/).map(x => x.trim()).filter(Boolean)) {
        const k = sentence(part); k ? count[k] = (count[k] || 0) + 1 : bad.push(part);
      }
      const done = Object.entries(count).map(([k, n]) => k === 'داخلی' ? 'قانون تضاد از راه هم‌معنی از قبل در برنامه هست' : `${k}: ${n}`);
      return { ok: done.length, text: (done.length ? 'یاد گرفتم ✅\n' + done.join('\n') : 'چیزی برای یادگیری پیدا نکردم.') + (bad.length ? '\n\nثبت نشد (سؤال، تناقض یا خیلی کوتاه):\n' + bad.join('\n') : ''), steps: ['تقسیم متن به جمله‌ها', 'تشخیص نوع هر جمله', 'ذخیره؛ قابل ویرایش در ⚙︎'], src: 'یادگیری' };
    }
    // پیام چت: فقط با «یاد بگیر»
    function chat(q) {
      const m = /^\s*(?:یاد[\s\u200c]*بگیر|به خاطر بسپار|بخاطر بسپار)\s*:?\s*([\s\S]+)$/.exec(q);
      return m ? text(m[1]) : null;
    }
    // «آیا …؟» با استفاده از یادداشت‌های مرتبط
    function infer(q) {
      const t = clean(q); if (!/^آیا /.test(t) || !root.NEUROSYM) return null;
      const words = s => key(s).split(' ').map(w => w.replace(/(ها|ی)$/, '')).filter(w => w.length > 2 && !['ایا', 'است', 'هست', 'هر', 'همه', 'هیچ'].includes(w));
      const seen = new Set(words(t)), use = [], pool = taught().filter(x => x.note);
      for (let grew = true; grew && use.length < 20;) { grew = false; for (const n of pool) if (!use.includes(n) && words(n.q).some(w => seen.has(w))) { use.push(n); words(n.q).forEach(w => seen.add(w)); grew = true; } }
      if (!use.length) return null;
      const full = use.map(n => n.q).join('. ') + '. ' + t;
      return (root.REASON && root.REASON.solve(full)) || root.NEUROSYM.solve(full);
    }
    function list() {
      const M = H.memory, out = [], d = k => M.disp[k] || k, done = new Set();
      for (const t of taught()) out.push({ type: 'taught', ref: t, line: t.note ? t.q : `${t.q} = ${t.a}` });
      for (const [a, b] of Object.entries(M.syn)) if (a !== b) out.push({ type: 'syn', ref: a, line: `هم معنی: ${d(a)} = ${d(b)}` });
      for (const [a, bs] of Object.entries(M.ant || {})) for (const b of bs) { const k = [a, H.norm(b)].sort().join('|'); if (!done.has(k)) { done.add(k); out.push({ type: 'ant', ref: [a, H.norm(b)], line: `متضاد: ${d(a)} = ${b}` }); } }
      for (const r of M.cmp || []) out.push({ type: 'cmp', ref: r, line: `${d(r.hi)} از ${d(r.lo)} ${d(r.b)} تر است` });
      return out;
    }
    function remove(it) {
      const M = H.memory;
      if (it.type === 'taught') { const i = taught().indexOf(it.ref); if (i >= 0) taught().splice(i, 1); saveBot(); }
      if (it.type === 'syn') delete M.syn[it.ref];
      if (it.type === 'ant') for (const [x, y] of [it.ref, [...it.ref].reverse()]) { M.ant[x] = (M.ant[x] || []).filter(v => H.norm(v) !== y); if (!M.ant[x].length) delete M.ant[x]; }
      if (it.type === 'cmp') M.cmp.splice(M.cmp.indexOf(it.ref), 1);
      H.save();
    }
    function edit(it, line) {
      const before = JSON.stringify(H.memory), old = taught().slice();
      remove(it);
      const r = text(line);
      if (r.ok && !/ثبت نشد/.test(r.text)) return r;
      H.restore(JSON.parse(before)); taught().splice(0, taught().length, ...old); saveBot();
      return { ...r, ok: 0 };
    }
    return { text, chat, infer, list, remove, edit };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.FaLearn = make;
})(typeof window !== 'undefined' ? window : globalThis);
