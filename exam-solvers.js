/* حل‌کننده‌های عمومی سؤال محاسباتی (بدون حفظ کردن سؤال): درخت، گراف، زیرمجموعه، عملگر فازی، معیارهای طبقه‌بندی */
(function (root) {
  const n = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[أ]/g, 'ا').replace(/ي/g, 'ی').replace(/\u200c/g, ' ').replace(/٫/g, '.');
  const R = [
    [/درخت.*?(\d+) *راس.*یال/, m => m[1] - 1, 'درخت n رأسی، n−1 یال دارد'],
    [/گراف کامل.*?(\d+) *راس.*یال/, m => m[1] * (m[1] - 1) / 2, 'n(n−1)/2'],
    [/(?:(\d+) *عضو.*زیر ?مجموعه|زیر ?مجموعه.*?(\d+) *عضو)/, m => 2 ** (m[1] || m[2]), '2ⁿ'],
    [/انشعاب *(\d+).*?عمق *(\d+).*گره/, m => { let t = 0; for (let i = 0; i <= +m[2]; i++) t += m[1] ** i; return t; }, 'Σ bⁱ برای i از 0 تا d']
  ];
  function solve(stem) {
    const s = n(stem), v = k => { const m = new RegExp(k + ' *= *([\\d.]+)').exec(s); return m ? +m[1] : null; };
    for (const [re, f, why] of R) { const m = re.exec(s); if (m) return { value: f(m), why }; }
    const a = v('[μm]A'), b = v('[μm]B');
    if (a !== null && /مکمل/.test(s)) return { value: 1 - a, why: 'مکمل فازی 1−μ' };
    if (a !== null && b !== null && /∩|اشتراک/.test(s)) return { value: Math.min(a, b), why: 'اشتراک فازی min' };
    if (a !== null && b !== null && /∪|اجتماع/.test(s)) return { value: Math.max(a, b), why: 'اجتماع فازی max' };
    const tp = v('TP'), fp = v('FP'), fn = v('FN');
    if (tp !== null && fp !== null && /precision|دقت مثبت/i.test(s)) return { value: tp / (tp + fp), why: 'TP/(TP+FP)' };
    if (tp !== null && fn !== null && /recall|بازخوانی/i.test(s)) return { value: tp / (tp + fn), why: 'TP/(TP+FN)' };
    return null;
  }
  // گزینه‌ی هم‌مقدار؛ فقط اگر دقیقاً یکی باشد
  function pick(q) {
    const r = solve(q.stem); if (!r) return null;
    const same = q.options.map((o, i) => Math.abs(parseFloat(n(o)) - r.value) < .006 ? i : -1).filter(i => i >= 0);
    return same.length === 1 ? { pick: same[0], why: 'محاسبه: ' + r.why + ' = ' + +r.value.toFixed(3) } : null;
  }
  const api = { solve, pick };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EXSOLVE = api;
})(typeof window !== 'undefined' ? window : globalThis);
