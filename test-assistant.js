// node test-assistant.js — همهٔ نمونه‌های آزمون‌های منطق از مسیر دستیار
const A = require('./assistant.js'), fs = require('fs');
let n = 0, good = 0; const bad = [];
for (const file of ['test-logic.js', 'test-reason.js', 'test-parser.js', 'test.js'])
  for (const m of fs.readFileSync(__dirname + '/' + file, 'utf8').matchAll(/\[\s*'([^'\n]*(?:آیا |ایا |چه کسی|می‌گیریم)[^'\n]*)'\s*,\s*'([^'\n]*)'/g)) {
    const [, q, want] = m, r = A.solve(q); n++;
    const w = want === 'نتیجه نمی‌شود' || want === 'نمی‌دانم' ? 'نمی‌' : want;
    r && r.text.includes(w) ? good++ : bad.push(`${file}: ${q} | انتظار ${want} | ${r ? r.text.split('\n')[0] : 'بی‌پاسخ'}`);
  }
bad.forEach(x => console.log('✗', x));
console.log(`${good}/${n} passed`); process.exit(bad.length ? 1 : 0);
