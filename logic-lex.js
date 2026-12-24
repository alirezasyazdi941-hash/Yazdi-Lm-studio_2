/* ماژول ۱ — واژه‌شناسی: یکدست‌سازی متن و شناخت فعل، ربط، جمع و نفی */
(function (root) {
  const T = typeof module !== 'undefined' && module.exports ? require('./fa-token.js') : root.FaToken;
  const X = typeof module !== 'undefined' && module.exports ? require('./fa-lex.js') : root.FaLex;
  const FA = '۰۱۲۳۴۵۶۷۸۹';
  const past = w => T.PAST.has(w) || (w[0] === 'ن' && T.PAST.has(w.slice(1)));
  function normalize(s) {
    return T.colloquial(String(s || ''))
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/آ/g, 'ا').replace(/[أإ]/g, 'ا')
      .replace(/[\u064B-\u065F\u0640]/g, '').replace(/[۰-۹]/g, d => FA.indexOf(d))
      .replace(/\u200c/g, ' ')
      .replace(/(^|\s)(ن?می)\s+/g, '$1$2')
      .replace(/(بزرگ|کوچک|بلند|کوتاه|سریع|کند|سرد|گرم|سبک|سنگین|جوان|پیر|ارزان|گران|ضعیف|قوی) تر(?=$|[\s.،؟?!])/g, '$1تر')
      .replace(/ (هایی|های|ها|ای)(?=$|[\s.،؟?!])/g, '')
      .replace(/[ \t]+/g, ' ').trim();
  }
  const COPULA = /^(است|هست|هستند|هستیم|باشد|باشند|بود|بودند|شود|شوند|شد|شدند|میشود|میشوند)$/;
  const NOT_COPULA = /^(نیست|نیستند|نیستیم|نباشد|نباشند|نبود|نبودند|نشود|نشوند|نشد|نشدند|نمیشود|نمیشوند)$/;
  // واژه‌هایی که معنایشان از منطق کلاسیک بیرون است؛ به‌جای حدس زدن، رد می‌شوند
  const UNSUPPORTED = /(^| )(شاید|گاهی|احتمالا|ممکن|باید|اکثر|اغلب|بیشتر|قبل|بعد|چون|زیرا|همیشه|هرگز|چند)( |$)/;

  const singular = w => w.replace(/گان$/, 'ه').replace(/(.{2,})(هایی|های|ها)$/, '$1');

  /* فعل ← {stem, neg}: «میبارد»، «ببارد» و «نمیبارد» یک ریشه دارند */
  function verb(w) {
    let neg = false, v = w;
    const known = X.VERBS.get(w); if (known) return { stem: known.lemma, neg: known.neg };
    if (past(v)) return T.PAST.has(v) ? { stem: v, neg } : { stem: v.slice(1), neg: true };
    if (/^نمی.{2,}/.test(v)) { neg = true; v = v.slice(3); }
    else if (/^می.{2,}/.test(v)) v = v.slice(2);
    else if (/^ن(دارد|دارند|کند|کنند|رود|روند|اید|ایند|خواند|خوانند|داند|دانند)$/.test(v)) { neg = true; v = v.slice(1); }
    else if (/^ب.{2,}(د|ند)$/.test(v) && !/^(بلند|بد|برند)$/.test(v)) v = v.slice(1);
    return { stem: v.replace(/ند$/, 'د'), neg };
  }
  const isVerb = w => past(w) || /^(ن?می.{2,}|ن?دار(د|ند)|ن?کن(د|ند)|ب.{2,}(د|ند))$/.test(w) && !/^(بلند|برند|میلاد|میدان)$/.test(w);
  const ends = c => { const w = c.split(' ').pop(); return COPULA.test(w) || NOT_COPULA.test(w) || isVerb(w); };

  const api = { normalize, singular, verb, isVerb, ends, COPULA, NOT_COPULA, UNSUPPORTED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LogicLex = api;
})(typeof window !== 'undefined' ? window : globalThis);
