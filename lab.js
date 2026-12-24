/* کارگاه درون‌مرورگری: «ویکی: موضوع» (دانش تازه ← منابع) و «ساخت داده ۲» (فایل JSONL) — بدون سرور */
(function (root) {
  const API = 'https://fa.wikipedia.org/w/api.php?origin=*&format=json&action=query&';
  async function wiki(topic) {
    const u = API + new URLSearchParams({ generator: 'search', gsrsearch: topic, gsrlimit: 5, prop: 'extracts', explaintext: 1, exintro: 1, exlimit: 5 });
    const r = await fetch(u); if (!r.ok) throw Error('HTTP ' + r.status);
    return Object.values((await r.json()).query?.pages || {}).filter(p => (p.extract || '').length > 80).sort((a, b) => a.index - b.index);
  }
  function dataset(mb) {
    let seed = Date.now() % 2147483646 + 1; const rnd = n => (seed = (seed * 48271) % 2147483647) % n, int = (a, b) => a + rnd(b - a + 1);
    const ops = [() => `ترکیب ${int(6, 60)} از ${int(2, 6)}`, () => `جایگشت ${int(5, 30)} از ${int(2, 5)}`, () => `ب م م ${int(12, 9999)} ${int(12, 9999)}`, () => `ک م م ${int(2, 500)} ${int(2, 500)}`,
      () => `${int(10, 999999)} به پیمانه ${int(2, 997)}`, () => `تجزیه ${int(12, 999999)}`, () => `دترمینان [[${int(-9, 9)},${int(-9, 9)}],[${int(-9, 9)},${int(-9, 9)}]]`];
    const seen = new Set(), rows = []; let size = 0, miss = 0;
    while (size < mb * 1e6 && miss < 1e5) {
      const q = ops[rnd(ops.length)](), a = !seen.has(q) && root.MATHX.solve(q);
      if (!a) { miss++; continue; }
      seen.add(q); const line = JSON.stringify({ q, a: a.text }) + '\n'; rows.push(line); size += new TextEncoder().encode(line).length;
    }
    return rows;
  }
  async function run(q) {
    const out = (text, ...steps) => ({ text, steps, src: 'کارگاه' });
    let m = /^\s*ویکی\s*:\s*(.+)$/.exec(q);
    if (m) try {
      const pages = await wiki(m[1].trim()); if (!pages.length) return out('چیزی پیدا نشد.');
      await root.addSource('ویکی‌پدیا: ' + m[1].trim(), pages.map(p => p.title + ': ' + p.extract).join('\n\n'));
      return out(`به منابع افزوده شد (${pages.map(p => p.title).join('، ')}).\n\n${pages[0].extract.slice(0, 500)}\n— ویکی‌پدیای فارسی، CC BY-SA`, 'جست‌وجو در ویکی‌پدیا', 'ذخیره در منابع همین گوشی');
    } catch (e) { return out('دریافت از ویکی‌پدیا نشد: ' + e.message + '\nاینترنت یا VPN را بررسی کن.'); }
    m = /^\s*ساخت داده\s*([\d۰-۹]*)\s*$/.exec(q);
    if (m) {
      const mb = Math.min(5, Math.max(1, +m[1].replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)) || 1)), rows = dataset(mb);
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(rows, { type: 'application/json' })); a.download = `math-fa-${mb}mb.jsonl`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      return out(`${rows.length} پرسش و پاسخ ریاضی ساخته شد (${mb} مگابایت) و دانلود آن شروع شد.`, 'جواب‌ها با موتور ریاضی محاسبه شدند');
    }
    return null;
  }
  const api = { run, dataset };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LAB = api;
})(typeof window !== 'undefined' ? window : globalThis);
