/* برنامه‌ریز چندقصدی + شمارش و احتمال با راستی‌آزمایی مستقل (فرمول در برابر شمارش کامل) */
(function (root) {
  const fa = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ');
  const fact = n => n < 2 ? 1 : n * fact(n - 1);
  // اطمینان فقط از نتیجهٔ بررسی می‌آید، نه از لحن پاسخ
  const checked = (formula, brute, how) => formula === brute
    ? { text: `**${formula}**\n${how}\nمحاسبه تأیید شد (فرمول و شمارش کامل یکی شدند)؛ برداشت از سؤال را خودت بسنج`, src: 'ریاضی', steps: [how, `شمارش کامل: ${brute}`] }
    : { text: 'دو روش هم‌نظر نشدند؛ جواب قطعی نمی‌دهم.', src: 'ریاضی', steps: [`فرمول ${formula}، شمارش ${brute}`] };
  const WORDS = { دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8, نه: 9 };
  // عدد حرفی فقط پیش از «نفر / تاس / حرفی» به رقم تبدیل می‌شود تا «نه» (خیر) خراب نشود
  const digits = s => s.replace(/(^| )(دو|سه|چهار|پنج|شش|هفت|هشت|نه) (?=نفر|تاس|حرفی)/g, (_, p, w) => p + WORDS[w] + ' ');
  function dice(t) {
    const m = /(?:مجموع|جمع(?:شان| آن ?ها)?)(?: 2 تاس)? (?:(حداقل|حداکثر|بیشتر از|کمتر از) )?(\d+)(?!\d| تاس)/.exec(t);
    if (!m || !/احتمال/.test(t) || !/2 تاس/.test(t)) return null;
    const s = +m[2], test = { حداقل: x => x >= s, حداکثر: x => x <= s, 'بیشتر از': x => x > s, 'کمتر از': x => x < s }[m[1]] || (x => x === s);
    let hit = 0, formula = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (test(a + b)) hit++;
    for (let x = 2; x <= 12; x++) if (test(x)) formula += 6 - Math.abs(x - 7);
    const r = checked(formula, hit, 'تعداد حالت مطلوب از ۳۶ حالت');
    r.text = `احتمال = ${hit}/36\n` + r.text; return r;
  }
  function count(q) {
    const t = digits(fa(q)); let m;
    const d = dice(t); if (d) return d;
    if ((m = /(مجموع|جمع) (اعداد|عددهای) (\d+) تا (\d+)/.exec(t))) {
      const a = +m[3], b = +m[4]; if (b < a || b - a > 1e6) return null;
      let s = 0; for (let i = a; i <= b; i++) s += i;
      return checked((a + b) * (b - a + 1) / 2, s, `(${a}+${b})×${b - a + 1}÷2`);
    }
    if ((m = /(\d+) (نفر).*میز گرد/.exec(t)) && +m[1] > 0 && +m[1] <= 9) {
      const n = +m[1], seen = new Set();
      const go = (p, left) => { if (!left.length) { const i = p.indexOf(0); seen.add([...p.slice(i), ...p.slice(0, i)].join()); return; } left.forEach(x => go([...p, x], left.filter(y => y !== x))); };
      go([], [...Array(n).keys()]);
      return checked(fact(n - 1), seen.size, `(${n}−1)! ؛ چرخش‌ها یکی و قرینه‌ها متفاوت`);
    }
    if ((m = /حروف (?:کلمه )?«?([آ-ی]{2,})»?.*?(\d+) حرفی بدون تکرار/.exec(t))) {
      const L = [...new Set(m[1])], k = +m[2]; if (k > L.length || L.length > 9) return null;
      const seen = new Set();
      const go = (w, left) => { if (w.length === k) return seen.add(w); left.forEach(x => go(w + x, left.filter(y => y !== x))); };
      go('', L);
      return checked(fact(L.length) / fact(L.length - k), seen.size, `P(${L.length},${k}) رشتهٔ حرفی (معنادار بودن بررسی نشده)`);
    }
    return null;
  }
  const KINDS = [
    ['doc', 'پردازش سند', /پی ?دی ?اف|pdf|سند|فایل/i, []],
    ['extract', 'استخراج دانش', /استخراج|روابط|مفاهیم/, ['doc']],
    ['math', 'استدلال ریاضی', /ریاضی|معادله|فرمول|محاسبه/, ['extract']],
    ['prove', 'اثبات با ذکر منبع', /اثبات|منبع|استناد|شواهد/, ['extract', 'math']],
    ['code', 'تولید نرم‌افزار', /(مدل|برنامه|نرم ?افزار|سایت|اپ|کد|ابزار).*(بساز|بنویس|طراحی)/, ['doc', 'extract', 'math', 'prove']]
  ];
  // ساخت نرم‌افزار، وقتی خودش باید سند بخواند، آخرین گام است
  function plan(q) {
    const t = fa(q), ids = KINDS.filter(k => k[2].test(t)).map(k => k[0]);
    return KINDS.filter(k => ids.includes(k[0])).map(([id, name, , deps]) => ({ id, name, deps: deps.filter(d => ids.includes(d)) }));
  }
  // run(task, نتایج پیش‌نیازها) → { ok, text }
  function execute(tasks, run) {
    const done = {};
    for (const t of tasks) {
      const bad = t.deps.filter(d => !done[d].ok);
      if (bad.length) { done[t.id] = { ok: false, text: 'منتظر پیش‌نیاز' }; continue; }
      try { done[t.id] = run(t, t.deps.map(d => done[d])) || { ok: false, text: 'اجراکننده‌ای جواب نداد' }; }
      catch (e) { done[t.id] = { ok: false, text: e.message }; }
    }
    return done;
  }
  function solve(q, sourceText) {
    const c = count(q); if (c) return c;
    const tasks = plan(q);
    if (tasks.length < 3) return null;
    const eqs = s => s.split(/\n|[؛;]/).map(x => x.trim()).filter(x => /[\w)\]]\s*[=≤≥]\s*[-\w(\[]/.test(x)).slice(0, 12);
    const res = execute(tasks, (t, inp) => {
      if (t.id === 'doc') return sourceText ? { ok: true, text: `${sourceText.length} نویسه از منابع`, data: sourceText } : { ok: false, text: 'هنوز PDF اضافه نشده (⚙ ← منابع)' };
      if (t.id === 'extract') { const e = eqs(inp[0]?.data || sourceText || ''); return e.length ? { ok: true, text: e.map((x, i) => `[${i + 1}] ${x}`).join(' | '), data: e } : { ok: false, text: 'رابطه‌ای پیدا نشد' }; }
      return { ok: false, text: t.id === 'code' ? 'برنامه‌ریزی شد؛ سازندهٔ این نوع کد هنوز وصل نیست' : 'برنامه‌ریزی شد؛ بررسی خودکار این گام هنوز وصل نیست' };
    });
    return { src: 'برنامه‌ریز', steps: tasks.map(t => `${t.name} ← ${t.deps.join('، ') || 'بدون پیش‌نیاز'}`),
      text: 'درخواست به این وظیفه‌ها تقسیم شد:\n' + tasks.map((t, i) => `${i + 1}. ${res[t.id].ok ? '✓' : '○'} ${t.name}: ${res[t.id].text}`).join('\n') };
  }
  const api = { solve, count, plan, execute };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PLANNER = api;
})(typeof window !== 'undefined' ? window : globalThis);
