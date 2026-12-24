// node eval-exam.js  — نمرهٔ آزمون با منابع داخلی (بدون مدل بزرگ)
const fs = require('fs'); global.window = global; require('./chunks.js');
const E = require('./exam.js'), S = require('./sources.js');
const passages = global.CHUNKS.map(c => ({ name: c.srcTitle, text: c.text }));
// منابع کاربر: متن PDFهای GA و PSO (اگر کنار برنامه باشند؛ با pdftotext)
for (const n of ['GA', 'PSO']) if (fs.existsSync(n + '.txt')) passages.push(...S.chunk(fs.readFileSync(n + '.txt', 'utf8').normalize('NFKC')).map(text => ({ name: n + '.pdf', text })));
(async () => { for (const f of process.argv.slice(2).length ? process.argv.slice(2) : ['bench-dev.txt', 'bench-test.txt']) {
  const r = await E.run(fs.readFileSync(f, 'utf8'), passages); console.log(f, '→', r.text.split('نتیجه با کلید:')[1].replace(/\n/g, ' | ')); } })();
