/* دستیار دستور زبان فارسی (قاعده‌محور)
   «دستور: جمله»  ← نقش کلمه‌ها و ویژگی فعل
   «ویرایش: متن»  ← اصلاح نویسه، نیم‌فاصله، فاصلهٔ نشانه‌ها و هشدار ناهماهنگی نهاد و فعل */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const Tok = node ? require('./fa-token.js') : root.FaToken, T = node ? require('./tokenizer.js') : root.FaTokenizer;
  const PREP = new Set('از به با در برای بر بدون تا'.split(' '));
  const LINK = /^(است|هست|هستند|هستم|هستی|هستیم|هستید|بود|بودم|بودی|بودیم|بودید|بودند|نیست|نیستم|نیستی|نیستیم|نیستید|نیستند|نبود|نبودند|شد|شدند|می‌شود|می‌شوند|باشد|باشند)$/;
  const LIGHT = /^(ن?می‌?)?ن?(کرد|کن|داد|ده|زد|زن|شد|شو|گرفت|گیر|کشید|کش|خورد|خور|داشت|دار)(م|ی|د|یم|ید|ند)?$/;
  const PARTNER = new Set('کار بازی فکر صحبت تلاش شروع تمام حل ثبت انجام بررسی استفاده انتخاب محاسبه حرف گوش نشان یاد ادامه توقف پیدا درست آماده اجرا ذخیره حذف تغییر'.split(' '));
  const PERSON = { 'م': 'من (اول‌شخص مفرد)', 'ی': 'تو (دوم‌شخص مفرد)', '': 'او (سوم‌شخص مفرد)', 'د': 'او (سوم‌شخص مفرد)', 'یم': 'ما (اول‌شخص جمع)', 'ید': 'شما (دوم‌شخص جمع)', 'ند': 'آنها (سوم‌شخص جمع)' };
  const PRON = { 'من': 'م', 'تو': 'ی', 'ما': 'یم', 'شما': 'ید', 'آنها': 'ند', 'انها': 'ند', 'ایشان': 'ند' };

  function ending(t) {
    const w = t.text.replace(/\u200c/g, '');
    if (/^(است|هست|نیست)$/.test(w)) return '';
    const past = t.feats.includes('گذشته') || /^ن?(بود|شد|هست|نیست)/.test(w);
    const stem = w.replace(/^ن?می/, '');
    if (past && Tok.PAST.has(stem.replace(/^ن/, ''))) return '';
    return (/(یم|ید|ند|م|ی|د)$/.exec(stem) || [''])[0];
  }
  const join = a => a.map(t => t.text).join(' ');
  function clause(text) {
    const toks = Tok.tokenize(text).filter(t => t.type !== 'نشانه'); if (!toks.length) return null;
    const out = [], last = toks[toks.length - 1];
    let verb = null, body = toks;
    if (LINK.test(last.text) || last.pos === 'فعل' || last.pos.startsWith('فعل ربطی')) {
      verb = [last]; body = toks.slice(0, -1);
      const prev = body[body.length - 1];
      if (prev && !LINK.test(last.text) && LIGHT.test(last.text) && PARTNER.has(prev.text)) verb.unshift(body.pop());
    }
    const link = verb && LINK.test(last.text);
    const phrases = [], ra = body.findIndex(t => t.text === 'را');
    let rest = [], prep = null;
    const flush = () => { if (prep) phrases.push(prep); prep = null; };
    body.forEach((t, i) => {
      if (i === ra) { flush(); return; }
      if (PREP.has(t.text)) { flush(); prep = [t]; }
      else if (prep && !(prep.length >= 3 || (ra > i && prep.length >= 2))) prep.push(t);
      else { flush(); rest.push({ t, i }); }
    });
    flush();
    let subject = [], object = [], other = [];
    const words = rest.map(x => x.t);
    if (ra >= 0) {
      const before = rest.filter(x => x.i < ra).map(x => x.t);
      // نهاد: ضمیر یا نخستین واژه، وقتی پیش از «را» بیش از یک گروه هست
      if (before.length > 1) subject = [before.shift()];
      object = before; other = rest.filter(x => x.i > ra).map(x => x.t);
    } else if (link) {
      if (words.length > 1) { subject = words.slice(0, -1); other = words.slice(-1); } else other = words;
    } else { subject = words.slice(0, 1); other = words.slice(1); }
    if (subject.length) out.push('نهاد (فاعل): ' + join(subject));
    if (object.length) out.push('مفعول: ' + join(object) + ' + را');
    for (const p of phrases) out.push((/^(در|تا)$/.test(p[0].text) ? 'متمم/قید: ' : 'متمم: ') + join(p));
    if (other.length) out.push((link ? 'مسند: ' : 'قید/سایر: ') + join(other));
    if (verb) {
      const v = verb[verb.length - 1], e = ending(v);
      const tense = v.feats.includes('گذشته') || /^ن?(بود|شد)/.test(v.text) ? (v.feats.includes('استمراری') ? 'گذشتهٔ استمراری' : 'گذشته') : v.feats.includes('التزامی') ? 'مضارع التزامی' : 'حال';
      out.push(`فعل${link ? ' ربطی' : verb.length > 1 ? ' مرکب' : ''}: ${join(verb)} — ${tense}، ${v.feats.includes('منفی') || /^(نیست|نبود)/.test(v.text) ? 'منفی' : 'مثبت'}، ${PERSON[e]}`);
      if (!subject.length) out.push('نهاد جدا نیامده؛ از شناسهٔ فعل: ' + PERSON[e].split(' ')[0]);
    } else out.push('فعلی تشخیص داده نشد');
    return { lines: out, subject, verb };
  }
  const sentences = s => T.clean(s).split(/[.!؟?؛\n]+/).map(x => x.trim()).filter(Boolean);
  const analyze = text => sentences(text).map(s => { const c = clause(s); return c ? `**${s}**\n${c.lines.join('\n')}` : ''; }).filter(Boolean).join('\n\n');

  function edit(text) {
    const changes = [], step = (s, next, label) => { if (next !== s) changes.push(label); return next; };
    let s = text;
    s = step(s, s.replace(/ي|ى/g, 'ی').replace(/ك/g, 'ک'), 'حرف‌های عربی ی و ک');
    s = step(s, s.replace(/(^|\s)(ن?می)[ \t]*(?=(کن|شو|رو|خوان|خور|دان|ده|گیر|زن|ساز|گوی|بین|توان|خواه|آی|رس|مان|کرد|شد|رفت|خواند|خورد|دانست|داد|گرفت|زد|ساخت|گفت|دید|توانست|خواست)(م|ی|د|یم|ید|ند)?(?![\u0621-\u06CC]))/g, '$1$2\u200c'), 'نیم‌فاصلهٔ «می»');
    s = step(s, s.replace(/([\u0621-\u06CC])[ \t]+(ها|های|هایی|تر|ترین)(?![\u0621-\u06CC])/g, '$1\u200c$2'), 'نیم‌فاصلهٔ «ها/تر»');
    s = step(s, s.replace(/[ \t]+([.،؛:!؟?)»])/g, '$1').replace(/([(«])[ \t]+/g, '$1'), 'فاصلهٔ اضافه کنار نشانه');
    s = step(s, s.replace(/([،؛؟!])(?=[\u0621-\u06CC])/g, '$1 ').replace(/([\u0621-\u06CC])\.(?=[\u0621-\u06CC])/g, '$1. '), 'فاصله پس از نشانه');
    s = step(s, s.replace(/([\u0621-\u06CC])\?/g, '$1؟').replace(/([\u0621-\u06CC]),/g, '$1،').replace(/([\u0621-\u06CC]);/g, '$1؛'), 'نشانه‌های فارسی');
    s = step(s, s.replace(/[ \t]{2,}/g, ' '), 'فاصلهٔ تکراری');
    const warnings = [];
    for (const sen of sentences(s)) {
      const c = clause(sen); if (!c?.verb || !c.subject.length) continue;
      const want = PRON[c.subject[0].text], got = ending(c.verb[c.verb.length - 1]);
      if (c.subject.length === 1 && want && got !== want) warnings.push(`در «${sen}» نهاد «${c.subject[0].text}» است؛ شناسهٔ فعل باید «${want}» باشد.`);
    }
    return { text: s, changes, warnings };
  }
  function solve(q) {
    const m = /^\s*(دستور|دستور زبان|نقش|تجزیه|ویرایش)\s*:\s*([\s\S]+)$/.exec(q); if (!m) return null;
    if (m[1] !== 'ویرایش') return { text: analyze(m[2]) || 'جمله‌ای پیدا نشد.', src: 'دستور زبان', steps: ['جداکردن جمله‌ها', 'تشخیص فعل از پایان جمله', 'نقش گروه‌ها با حرف اضافه و «را»', 'قاعده‌محور است؛ در جملهٔ پیچیده ممکن است خطا کند'] };
    const r = edit(m[2].trim());
    return { text: r.text + (r.warnings.length ? '\n\n⚠️ ' + r.warnings.join('\n⚠️ ') : ''), src: 'دستور زبان', steps: r.changes.length ? r.changes : ['مورد نوشتاری برای اصلاح پیدا نشد'] };
  }
  const api = { analyze, edit, solve, clause };
  if (node) module.exports = api; else root.FaGrammar = api;
})(typeof window !== 'undefined' ? window : globalThis);
