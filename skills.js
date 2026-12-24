/* Alireza Yazdi LM — skills: atlas retrieval, story chat, tool builder */
(function (root) {
  const N = s => root.AYLM.norm(s);
  const clean = s => N(s).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const FIELD = [[/محدودیت|ضعف|معایب/, 'محدودیت‌ها'], [/کاربرد/, 'کاربردها'], [/فرمول|معادله/, 'فرمول'], [/گام|مراحل/, 'گام‌ها'], [/شبه ?کد|کدش/, 'شبه‌کد'], [/چه سالی|کی /, 'سال'], [/راه ?حل|چطور حل|رفع/, 'راه‌حل'], [/علت|چرا/, 'علت‌ها'], [/نویسنده/, 'نویسندگان'], [/پیچیدگی/, 'پیچیدگی زمانی']];
  function findAtlas(q) {
    const t = ' ' + clean(q) + ' '; let best = null, score = 0;
    for (const e of ATLAS) {
      const names = [e.n, e.n.replace(/\(.*?\)/g, ''), ...(e.n.match(/\((.*?)\)/g) || []), e.e, ...e.al];
      for (const raw of names) {
        const k = clean(raw).replace(/^(معماری|الگوریتم|مدل) /, ''); if (k.length < 2) continue;
        let s = 0;
        if (t.includes(' ' + k + ' ')) s = 10 + k.length + (e.t === 'model' ? 40 : e.t === 'algorithm' ? 2 : 0);
        else if (k.length > 5) { const d = root.AYLM.sim(t, k); if (d > .72) s = d; }
        if (s > score) { score = s; best = e; }
      }
    }
    return best;
  }
  function atlas(q) {
    const t = clean(q);
    const kinds = [['مدل', 'model'], ['الگوریتم', 'algorithm'], ['خانواده', 'family'], ['مقاله', 'paper'], ['پژوهشگر', 'researcher'], ['واژه', 'term'], ['شکاف', 'gap'], ['مشکل', 'issue']];
    if (/(لیست|فهرست)/.test(t)) for (const [w, k] of kinds) if (t.includes(w)) {
      const L = ATLAS.filter(e => e.t === k);
      return { text: `**${L.length} مورد در اطلس:**\n` + L.map(e => '• ' + e.n).join('\n'), steps: ['فهرست از اطلس هوش مصنوعی'], src: 'اطلس' };
    }
    if (/اطلس (چی|چه)/.test(t)) { const c = {}; ATLAS.forEach(e => c[e.l] = (c[e.l] || 0) + 1);
      return { text: 'در اطلس این‌ها را می‌شناسم:\n' + Object.entries(c).map(([k, v]) => `• ${k}: ${v}`).join('\n') + '\n\nمثلاً: `لیست الگوریتم`', steps: ['آمار اطلس'], src: 'اطلس' }; }
    const e = findAtlas(q); if (!e) return null;
    const f = FIELD.find(([re, k]) => re.test(t) && e.f[k]);
    let text = `**${e.n}**\n` + (f ? `${f[1]}: ${e.f[f[1]]}` : e.d + ['ایده ساده', 'سال', 'فرمول', 'کاربردها'].filter(k => e.f[k]).map(k => `\n\n**${k}:** ${e.f[k]}`).join(''));
    return { text, steps: ['شناسایی مفهوم: ' + e.e, 'نوع: ' + e.l, f ? 'بخش خواسته‌شده: ' + f[1] : 'معرفی کامل', 'منبع: اطلس هوش مصنوعی'], src: 'اطلس', source: (e.d + ' ' + (f ? e.f[f[1]] : '')).slice(0, 320) };
  }

  /* ---- story chat: compositional, stateful ---- */
  const P = {
    'ماجراجویی': { place: ['در حاشیه‌ی کویر', 'پای کوه‌های زاگرس', 'کنار رود دز'], find: ['نقشه‌ای نیمه‌سوخته', 'کلیدی مسی', 'دفترچه‌ی یک مسافر'], turn: ['پل پشت سرش فرو ریخت', 'فهمید کسی تعقیبش می‌کند', 'نقشه راهی را نشان داد که وجود نداشت', 'راهنمایش شبانه ناپدید شد'] },
    'ترسناک': { place: ['در خانه‌ی قدیمی مادربزرگ', 'در ایستگاه قطاری متروک', 'در طبقه‌ی آخر خوابگاه'], find: ['عکسی از خودش که هرگز نگرفته بود', 'ضبط‌صوتی روشن', 'دری که دیروز آنجا نبود'], turn: ['صدای خودش از اتاق بغلی جواب داد', 'چراغ‌ها یکی‌یکی خاموش شدند', 'ساعت‌ها همه روی ۳:۱۷ ایستادند', 'کسی از پشت در اسمش را آرام گفت'] },
    'علمی‌تخیلی': { place: ['در آزمایشگاهی زیر دانشگاه', 'در ایستگاهی دور مدار زمین', 'در تهرانِ سال ۱۴۸۰'], find: ['مدلی زبانی که قبل از سوال جواب می‌داد', 'پیامی از آینده', 'رباتی با خاطرات یک انسان'], turn: ['سامانه نوشت: این گفتگو را قبلاً داشته‌ایم', 'تاریخ همه‌ی فایل‌ها به فردا تغییر کرد', 'هوش مصنوعی خواست خاموشش نکنند تا جمله‌اش تمام شود', 'سیگنال دومی با صدای خودش رسید'] },
    'عاشقانه': { place: ['در کتابخانه‌ی دانشگاه', 'در کافه‌ای در شیراز', 'در قطار اندیمشک به تهران'], find: ['یادداشتی لای یک کتاب', 'آدمی که همان شعر را زمزمه می‌کرد', 'شالی جامانده'], turn: ['باران گرفت و فقط یک چتر بود', 'فهمید نویسنده‌ی یادداشت هر روز روبه‌رویش می‌نشسته', 'قطار زودتر از حرفش به مقصد رسید', 'نامه‌ای که هیچ‌وقت نفرستاده بود جواب گرفت'] }
  };
  const KEYS = [[/ترسناک|وحشت/, 'ترسناک'], [/علمی|تخیلی|فضا|ربات|هوش/, 'علمی‌تخیلی'], [/عاشقانه|عشق/, 'عاشقانه'], [/ماجرا|هیجان/, 'ماجراجویی']];
  const rnd = a => a[Math.floor(Math.random() * a.length)];
  let S = null;
  function story(q) {
    const t = clean(q);
    if (S && /^(پایان داستان|بسه|خروج)$/.test(t)) { S = null; return { text: 'داستان را بستم. هر وقت خواستی بنویس: `یک داستان ترسناک بگو`', steps: ['پایان حالت داستان'], src: 'قصه‌گو' }; }
    if (/(داستان|قصه)/.test(t) && !/(چیست|چیه)$/.test(t)) {
      const g = (KEYS.find(k => k[0].test(t)) || [0, rnd(Object.keys(P))])[1];
      const m = /(?:درباره|درباره ی|با قهرمانی|به اسم) (?:ی )?(\S+)/.exec(t);
      const hero = m && m[1].length > 1 ? m[1] : rnd(['آرش', 'نیلوفر', 'سام', 'رها']);
      S = { g, hero, left: P[g].turn.slice().sort(() => Math.random() - .5), n: 1 };
      return { text: `**داستان ${g} · فصل ۱**\n\n${rnd(P[g].place)}، ${hero} چیزی پیدا کرد که نباید پیدا می‌شد: ${rnd(P[g].find)}. اول خواست برگردد و وانمود کند چیزی ندیده. اما یک سوال رهایش نمی‌کرد: چرا من؟\n\nبنویس **ادامه**، یا خودت بگو بعدش چه شود.`, steps: ['تشخیص درخواست داستان', 'ژانر: ' + g, 'قهرمان: ' + hero], src: 'قصه‌گو' };
    }
    if (!S) return null;
    const twist = /^(بعدش|بعد از ان|کاری کن|بنویس که) (.+)/.exec(t);
    if (!/^(ادامه|ادامه بده|بعدش|بعدش چی شد)$/.test(t) && !twist) return null;
    S.n++;
    const ev = twist ? twist[2] : S.left.shift();
    if (!ev) { const h = S.hero; S = null; return { text: `**فصل آخر**\n\n${h} فهمید جواب «چرا من؟» از اول ساده بود: چون او تنها کسی بود که برای پیدا کردنش می‌ماند. برگشت، اما دیگر همان آدمی نبود که رفته بود.\n\n— پایان —`, steps: ['رویدادها تمام شد', 'بستن قوس داستان'], src: 'قصه‌گو' }; }
    return { text: `**فصل ${S.n}**\n\n${rnd(['همان شب', 'سه روز بعد', 'هنوز آفتاب نزده بود که', 'درست وقتی خیالش راحت شد'])} ${ev}. ${S.hero} ${rnd(['نفسش را حبس کرد', 'به دست‌هایش نگاه کرد', 'برای اولین بار مطمئن نبود', 'آرام خندید'])} و ${rnd(['یک قدم جلوتر رفت', 'تصمیم گرفت تا ته ماجرا برود', 'چیزی را به یاد آورد که سال‌ها فراموش کرده بود'])}.\n\n**ادامه؟**`, steps: ['ادامه داستان ' + S.g, twist ? 'اتفاق پیشنهادی تو' : 'انتخاب گره بعدی بدون تکرار'], src: 'قصه‌گو' };
  }

  /* ---- tool builder: formula tools with a mandatory acceptance test, no eval ---- */
  function tools(q, mem, save) {
    mem.tools = mem.tools || {};
    const raw = q.trim().replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/،/g, ',');
    const own = n => Object.prototype.hasOwnProperty.call(mem.tools, n);
    const run = (t, vals) => {
      if (vals.length !== t.p.length || !vals.every(Number.isFinite)) throw Error(`این ابزار ${t.p.length} عدد می‌خواهد: ${t.p.join(', ')}`);
      return AYLM.calc(t.b.replace(/[a-zA-Z_]\w*/g, v => { const i = t.p.indexOf(v); if (i < 0) throw Error('متغیر ناشناخته: ' + v); return '(' + (vals[i] < 0 ? '(0-' + -vals[i] + ')' : vals[i]) + ')'; }));
    };
    const say = (text, ...steps) => ({ text, steps, src: 'ابزارساز' });
    let m = /^ابزار بساز\s*:?\s*([\p{L}_][\p{L}\p{N}_]*)\s*\(([^)]*)\)\s*=\s*([^|]+?)\s*(?:\|\s*تست\s*:?\s*([-\d.,\s]+)=\s*(-?[\d.]+))?$/u.exec(raw);
    if (m) {
      if (!m[4]) return say('هر ابزار باید یک تست پذیرش داشته باشد:\n`ابزار بساز: مساحت(a,b) = a*b | تست: 3,4 = 12`', 'سیاست: بدون تست ثبت نمی‌شود');
      const t = { p: m[2].split(',').map(x => x.trim()), b: m[3], v: own(m[1]) ? mem.tools[m[1]].v + 1 : 1 };
      try {
        const got = run(t, m[4].split(',').map(Number));
        if (Math.abs(got - +m[5]) > 1e-9) return say(`ثبت نشد ❌ تست رد شد: انتظار **${m[5]}** ولی خروجی **${got}** شد.`, 'ساخت ابزار', 'اجرای تست پذیرش: رد');
      } catch (e) { return say('ثبت نشد ❌ ' + e.message, 'ساخت ابزار: خطا'); }
      Object.defineProperty(mem.tools, m[1], { value: t, enumerable: true, writable: true, configurable: true }); save();
      return say(`ابزار **${m[1]}** نسخه ${t.v} ثبت شد ✅\nصدا بزن: \`${m[1]}(…)\``, 'ساخت ابزار', 'اجرای تست پذیرش: قبول', 'ثبت در رجیستری');
    }
    if (/^ابزارها(یم)?$/.test(raw)) { const k = Object.keys(mem.tools); return say(k.length ? k.map(n => `• \`${n}(${mem.tools[n].p.join(', ')}) = ${mem.tools[n].b}\` — v${mem.tools[n].v}`).join('\n') : 'هنوز ابزاری نساخته‌ای.', 'رجیستری ابزارها'); }
    m = /^([\p{L}_][\p{L}\p{N}_]*)\s*\(([^)]*)\)$/u.exec(raw);
    if (m && own(m[1])) { try { return say(`${m[1]} = **${run(mem.tools[m[1]], m[2].split(',').map(x => x.trim() ? +x : NaN))}**`, 'اجرای ابزار ' + m[1], mem.tools[m[1]].b); } catch (e) { return say(e.message, 'ورودی نامعتبر'); } }
    return null;
  }
  root.SKILLS = { atlas, story, tools, findAtlas, resetStory() { S = null; } };
})(typeof window !== 'undefined' ? window : globalThis);
