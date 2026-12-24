/* منشأ ادعا، محدودهٔ دقیق متن، ارتباط با سؤال، میزان پشتیبانی شواهد و اصلاح پیشرفته OCR فارسی و ریاضی */
(function (root) {
  const BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
  const DIAC = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;

  // اصلاح خطاهای رایج OCR فارسی، عربی و ریاضی (سازگار با تست قبلی: 'كتاب ها مي شود' → 'کتاب\u200cها می\u200cشود')
  function ocrFix(s) {
    let t = String(s == null ? '' : s).normalize('NFKC')
      .replace(BIDI, '')
      .replace(/ﻻ/g, 'لا')
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ى/g, 'ی')
      .replace(/ة/g, 'ه').replace(/ۀ/g, 'ه').replace(/ؤ/g, 'و').replace(/[أإٱ]/g, 'ا')
      .replace(/ـ/g, '')
      .replace(DIAC, '');

    // اتصال شکستگی‌های خط (word-\nword)
    t = t.replace(/([a-zA-Z])-\s*\n\s*([a-zA-Z])/g, '$1$2');
    // اصلاح فاصله‌ی افتاده درون پیشوند/پسوندهای پرتکرار فارسی در خروجی OCR
    t = t
      .replace(/(^|\s)(ن?می) (?=[آ-ی])/g, '$1$2\u200c')
      .replace(/ (ها|های|هایی)(?![آ-ی])/g, '\u200c$1')
      .replace(/ (ترین|تر)(?=$|[\s.،؛:!؟)\]])/g, '\u200c$1')
      // اصلاح شکستگی‌های معروف OCR مثل «م ی شود» / «ه ا»
      .replace(/(^|\s)م\s+ی\s+/g, '$1می\u200c')
      .replace(/(^|\s)ن\s+م\s+ی\s+/g, '$1نمی\u200c')
      .replace(/(^|\s)م\s+ی\u200c/g, '$1می\u200c')
      .replace(/([آ-ی])\s+ه\s+ا(?=$|[\s.،؛:!؟])/g, '$1\u200cها')
      // اصلاح نیم‌فاصله تکراری یا چسبیده به فاصله
      .replace(/\u200c{2,}/g, '\u200c')
      .replace(/\s+\u200c|\u200c\s+/g, ' ')
      // اصلاح علائم ریاضی در OCR
      .replace(/(\d)\s*[xX×]\s*(\d)/g, '$1 × $2')
      .replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠')
      // اصلاح فاصله‌ی علائم نگارشی
      .replace(/\s+([.،؛:!؟])/g, '$1')
      .replace(/([.،؛:!؟])(?=[^\s\d.،؛:!؟)\]"'»])/g, '$1 ')
      .replace(/[ \t]{2,}/g, ' ');
    return t;
  }

  // اصلاح عمیق OCR همراه با گزارش تغییرات، امتیاز کیفیت و هشدارها
  function ocrFixDeep(s, opts = {}) {
    const raw = String(s == null ? '' : s);
    const changes = [];
    const warnings = [];
    let t = raw;

    const arabCount = (t.match(/[يكةۀؤأإٱـ]/g) || []).length;
    if (arabCount) changes.push(`${arabCount} نویسهٔ عربی/کشیده یکدست شد`);

    const brokenPrefix = (t.match(/(^|\s)ن?م\s+ی\s+/g) || []).length;
    if (brokenPrefix) changes.push(`${brokenPrefix} پیشوند «می/نمی» شکسته ترمیم شد`);

    t = ocrFix(t);

    if (opts.stripPageNumbers !== false) {
      const before = t;
      t = t.replace(/^\s*[-—–]?\s*[0-9۰-۹]{1,4}\s*[-—–]?\s*$/gm, '');
      if (t !== before) changes.push('شماره‌صفحه‌های سرگردان حذف شد');
    }

    // حذف خط‌تیره‌های نویز اسکن و خطوط تک‌نویسه‌ای بی‌معنا
    const noisyLines = (t.match(/^[^\p{L}\p{N}]{3,}$/gmu) || []).length;
    if (noisyLines) {
      t = t.replace(/^[^\p{L}\p{N}]{3,}$/gmu, '');
      changes.push(`${noisyLines} خط نویز اسکن حذف شد`);
    }

    // ادغام شکسته‌خط‌های وسط جمله فارسی
    if (opts.reflow !== false) {
      t = t.replace(/([آ-ی،])\n(?=[آ-ی])/g, '$1 ');
    }
    t = t.replace(/\n{3,}/g, '\n\n').trim();

    // سنجش کیفیت متن خروجی OCR
    const total = Math.max(1, t.length);
    const valid = (t.match(/[\p{L}\p{N}\s.,،؛:!؟()«»\-=+×÷≤≥≠\/]/gu) || []).length;
    const garbled = (t.match(/[\uFFFD□■▪◆|~`^\\]/g) || []).length;
    const singleCharRatio = (() => {
      const ws = t.split(/\s+/).filter(Boolean);
      if (!ws.length) return 0;
      return ws.filter(w => w.length === 1 && !/^[و،.0-9۰-۹]$/.test(w)).length / ws.length;
    })();
    let quality = (valid / total) - (garbled / total) * 3 - singleCharRatio * 0.45;
    quality = Math.max(0, Math.min(1, +quality.toFixed(3)));
    if (garbled > 2) warnings.push('نویسه‌های ناخوانا در خروجی OCR وجود دارد؛ تصویر را بررسی کن.');
    if (singleCharRatio > 0.18) warnings.push('احتمال شکستگی واژه‌ها در اسکن بالا است (فونت ریز یا چرخش تصویر).');
    if (/[=≤≥≠∑∫√]/.test(t)) warnings.push('فرمول یا نماد ریاضی دیده شد؛ عددها و عملگرها را با تصویر صفحه تطبیق بده.');

    return { text: t, changes, warnings, qualityScore: quality, repairedCount: changes.length };
  }

  const STOP = new Set('و در به از که را با این آن است هست چه چیست چرا آیا برای می شود شد بود ها های هایی دارد دارند یا اما اگر تا'.split(' '));
  const NEG_RE = /(نیست|نیستند|نمی|نشد|نبود|ندارد|ندارند|نادرست|غلط|مخالف|نقض|هرگز|هیچ)/;
  const words = s => [...new Set(ocrFix(s).replace(/\u200c/g, ' ').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 && !STOP.has(w)))];
  const nums = s => [...new Set((String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).match(/\d+(?:\.\d+)?/g) || []))];

  function assessAll(question, passages, limit = 5) {
    const qWords = words(question);
    if (!qWords.length || !Array.isArray(passages)) return [];
    const qNeg = NEG_RE.test(ocrFix(question));
    const qNums = nums(question);
    const hits = [];

    for (const p of passages) {
      const fullText = String(p?.text || '');
      if (!fullText.trim()) continue;
      let cursor = 0;
      for (const rawSpan of fullText.split(/(?<=[.!؟\n])/)) {
        const span = rawSpan.trim();
        const start = cursor;
        cursor += rawSpan.length;
        if (span.length < 4) continue;
        const wSet = new Set(words(span));
        const matched = qWords.filter(x => wSet.has(x));
        const missing = qWords.filter(x => !wSet.has(x));
        const score = matched.length / qWords.length;
        if (score <= 0) continue;
        const sNeg = NEG_RE.test(ocrFix(span));
        const sNums = nums(span);
        const numericMatch = qNums.length ? qNums.filter(n => sNums.includes(n)).length / qNums.length : 1;
        const numericConflict = qNums.length > 0 && sNums.length > 0 && numericMatch === 0;
        const negationConflict = qNeg !== sNeg && score >= 0.5;
        const supportScore = Math.max(0, Math.min(1, +(score * 0.7 + numericMatch * 0.2 + (negationConflict ? -0.35 : 0.1)).toFixed(3)));
        const supportLevel = negationConflict ? 'contradicted' : supportScore >= 0.7 ? 'supported' : supportScore >= 0.4 ? 'partial' : 'weak';
        hits.push({
          sourceId: p.id ?? null,
          name: p.name || p.title || 'منبع نامشخص',
          kind: p.kind || 'source',
          page: p.page ?? null,
          start,
          end: start + rawSpan.length,
          span: span.slice(0, 260),
          score: +score.toFixed(3),
          supportScore,
          supportLevel,
          negationConflict,
          numericConflict,
          matchedTerms: matched,
          missingTerms: missing
        });
      }
    }
    return hits.sort((a, b) => b.supportScore - a.supportScore || b.score - a.score).slice(0, limit);
  }

  function assess(question, passages) {
    return assessAll(question, passages, 1)[0] || null;
  }

  const level = s => s >= 0.7 ? 'زیاد' : s >= 0.4 ? 'متوسط' : 'کم';
  const supportLabel = l => ({ supported: 'پشتیبانی قوی', partial: 'پشتیبانی نسبی', contradicted: 'تعارض احتمالی (نفی/تناقض)', weak: 'پشتیبانی ضعیف' }[l] || 'نامشخص');

  function annotate(question, answer, passages) {
    const e = answer && assess(question, passages);
    if (!e) return answer;
    const loc = e.page ? ` · صفحه ${e.page}` : ` · بازهٔ [${e.start}–${e.end}]`;
    const warn = e.negationConflict ? '\n⚠️ تعارض قطبیت (اثبات/نفی) بین پرسش و منبع دیده شد.' : e.numericConflict ? '\n⚠️ عددهای پرسش و منبع یکسان نیستند.' : '';
    return {
      ...answer,
      evidence: e,
      text: `${answer.text}\n\nمنبع: ${e.name}${loc}\n«${e.span}»\nارتباط با سؤال: ${level(e.score)} (${Math.round(e.score * 100)}٪) · ارزیابی شواهد: ${supportLabel(e.supportLevel)} (${Math.round(e.supportScore * 100)}٪؛ هم‌پوشانی به‌تنهایی اثبات کامل نیست)${warn}`
    };
  }

  const api = { ocrFix, ocrFixDeep, assess, assessAll, annotate };
  if (typeof module !== 'undefined') module.exports = api; else root.EVIDENCE = api;
})(typeof window !== 'undefined' ? window : globalThis);
