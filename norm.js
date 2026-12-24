/* نرمال‌سازی فارسی — هم در ساخت نمایه (Node) و هم در مرورگر استفاده می‌شود */
(function (root) {
  var BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
  var DIAC = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
  var DIGITS_FA = '۰۱۲۳۴۵۶۷۸۹', DIGITS_AR = '٠١٢٣٤٥٦٧٨٩';
  var STOP = new Set(('و در به از که این آن را با برای است هست بود شد شود می نمی یک هر هم یا اما اگر تا بر همین همه ای آیا کدام چه چرا چگونه ' +
    'کرد کنند کند کرده شده شدن های ها ی های بین بی نیز خود بیشتر کمتر باید می‌شود دارد دارند داشت').split(/\s+/));
  var SUF = ['هایی', 'های', 'ها', 'ترین', 'تر'];

  /* نرمال‌سازی متن (حفظ فاصله‌ها و نیم‌فاصله‌ها برای نمایش‌پذیری) */
  function normalizeText(s, display) {
    s = String(s == null ? '' : s)
      .replace(BIDI, '')
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ى/g, 'ی')
      .replace(/ۀ/g, 'ه').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/[أإٱ]/g, 'ا')
      .replace(/ـ/g, '')
      .replace(DIAC, '')
      .replace(/[\u00A0\u2009\u202F]/g, ' ');
    if (!display) {   // برای نمایه‌سازی: ارقام و علائم یکدست می‌شوند؛ برای نمایش دست‌نخورده می‌مانند
      s = s.replace(/[۰-۹]/g, function (c) { return DIGITS_FA.indexOf(c); })
           .replace(/[٠-٩]/g, function (c) { return DIGITS_AR.indexOf(c); });
      s = s.replace(/[«»“”„]/g, '"').replace(/[‘’]/g, "'").replace(/،/g, ',').replace(/؛/g, ';').replace(/؟/g, '?').replace(/…/g, '...').replace(/٪/g, '%');
    }
    return s.replace(/[ \t]+/g, ' ').trim();
  }

  function stem(w) {
    if (!/[\u0600-\u06FF]/.test(w)) return w;
    for (var i = 0; i < SUF.length; i++) {
      var sf = SUF[i];
      if (w.length - sf.length >= 3 && w.slice(-sf.length) === sf) return w.slice(0, -sf.length);
    }
    return w;
  }

  /* توکن‌سازی برای BM25: نیم‌فاصله=فاصله، حذف علائم، ریشه‌یابی سبک، حذف کلمات توقف */
  function tokenize(s) {
    s = normalizeText(s).toLowerCase().replace(/\u200C/g, ' ');
    var raw = s.split(/[^0-9a-z\u0600-\u06FF]+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var w = raw[i];
      if (STOP.has(w)) continue;
      w = stem(w);
      if (w.length < 2 && !/[0-9]/.test(w)) continue;
      out.push(w);
    }
    return out;
  }

  /* پاکسازی متن PDF: حذف کنترل‌های دوطرفه و بازگرداندن فاصله‌های خورده‌شده به نیم‌فاصله */
  var KEEP_AFTER = /^(ن?می|ب)$/;
  var KEEP_BEFORE = /^(ها|های|هایی|ای|ام|ات|اش|ایم|اید|اند|تر|ترین|تان|شان|مان|ی|ین)$/;
  function fixZwnjSpacing(line) {
    // خطوط اسلاید گاهی کلمه‌ها را با نیم‌فاصله به هم چسبانده‌اند
    var parts = line.split('\u200C');
    if (parts.length < 4) return line;
    var spaces = (line.match(/ /g) || []).length;
    if (spaces * 2 > parts.length) return line; // خط سالم
    var out = parts[0];
    for (var i = 1; i < parts.length; i++) {
      var prev = parts[i - 1].split(/[\s]/).pop();
      var next = parts[i].split(/[\s.,:;)\u060C\u061B]/)[0];
      out += (KEEP_AFTER.test(prev) || KEEP_BEFORE.test(next)) ? '\u200C' : ' ';
      out += parts[i];
    }
    return out;
  }

  var api = { normalizeText: normalizeText, tokenize: tokenize, stem: stem, fixZwnjSpacing: fixZwnjSpacing };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaNorm = api;
})(typeof window !== 'undefined' ? window : globalThis);
