/* زیردستیار «مسئله‌ی کلامی»: مجموع بازه، چیدن، دو مجموعه (شمول و عدم شمول)، میانگین */
(function (root) {
  const norm = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/آ/g, 'ا').replace(/\u200c/g, ' ').replace(/(\d)(?=[^\d\s.,])/g, '$1 ').replace(/\s+/g, ' ').trim();
  const out = (text, ...steps) => ({ text, steps, src: 'ریاضی' });
  const fact = n => { let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return r; };
  function solve(q) {
    const t = norm(q); let m;
    if ((m = /(مجموع|جمع|حاصل ?جمع)( همه)?( ی)? (اعداد|عددهای) (زوج |فرد )?(از )?(\d{1,7}) تا (\d{1,7})/.exec(t))) {
      let a = BigInt(m[7]), b = BigInt(m[8]); const kind = (m[5] || '').trim(); if (a > b) [a, b] = [b, a];
      const step = kind ? 2n : 1n; if (kind) { const r = kind === 'زوج' ? 0n : 1n; if (a % 2n !== r) a++; if (b % 2n !== r) b--; }
      const n = b < a ? 0n : (b - a) / step + 1n;
      return out(String(n * (a + b) / 2n), `تعداد جمله‌ها: ${n}`, 'تعداد × (اولین + آخرین) ÷ ۲');
    }
    if ((m = /(\d{1,3}) (?:\S+ ){0,3}?(?:به )?چند (?:حالت|طریق|شکل|جور) .*(چید|ردیف|صف|کنار هم|مرتب)/.exec(t)) && !/دایره|میز گرد|تکراری|یکسان|\d+ (تا|نفر) را/.test(t) && (t.match(/\d+/g) || []).length === 1 && +m[1] <= 500)
      return out(String(fact(BigInt(m[1]))), `چیدن ${m[1]} شیء متمایز در یک ردیف: ${m[1]}!`);
    if (/(هیچ ?کدام|هر دو|حداقل یک|دست ?کم یک|فقط)/.test(t) && /هر دو/.test(t)) {
      const nums = (t.match(/\d+/g) || []).map(Number);
      if (nums.length === 4 && /^از \d+/.test(t)) {
        const [all, a, b, both] = nums, union = a + b - both;
        if (both > Math.min(a, b) || union > all) return out('داده‌ها با هم ناسازگارند.', 'اشتراک یا اجتماع از حد مجاز بزرگ‌تر است');
        const ask = t.split(/[.؟?]/).filter(x => x.trim()).pop();
        const v = /هیچ/.test(ask) ? all - union : /(حداقل|دست ?کم) یک/.test(ask) ? union : /فقط یک/.test(ask) ? union - both : null;
        if (v !== null) return out(String(v), `اجتماع = ${a} + ${b} − ${both} = ${union}`, 'اصل شمول و عدم شمول');
      }
    }
    if ((m = /میانگین (?:اعداد |عددهای )?((?:\d+ ?(?:،|,|و)? ?){2,})/.exec(t))) {
      const x = m[1].match(/\d+/g).map(Number), s = x.reduce((a, b) => a + b, 0);
      return out(String(+(s / x.length).toFixed(6)), `مجموع ${s} تقسیم بر ${x.length}`);
    }
    return null;
  }
  const api = { solve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.WORDMATH = api;
})(typeof window !== 'undefined' ? window : globalThis);
