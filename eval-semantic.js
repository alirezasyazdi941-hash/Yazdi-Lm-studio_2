// node eval-semantic.js [پوشهٔ نسخهٔ قبلی] — آیا پاسخ اول از همان متن مبدأ می‌آید؟
global.window = global; require('./chunks.js'); const C = global.CHUNKS;
const dir = process.argv[2] || '.', S = require(require('path').resolve(dir, 'sources.js'));
S.set(C.map((c, i) => ({ id: i, name: 'c' + i, cat: 'عمومی', chunks: [c.text] })));
let seed = 42; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const win = c => c.text.split(/\s+/).slice(4, 12).join(' ');
const typo = s => s.split(' ').map(w => w.length > 3 && rnd() < .25 ? (i => w.slice(0, i) + w.slice(i + 1))(1 + (rnd() * (w.length - 2) | 0)) : w).join(' ');
for (const [name, f] of [['سالم', s => s], ['غلط تایپی', typo]]) {
  seed = 42; let hit = 0, wrong = 0, n = 0;
  for (let i = 0; i < C.length; i += 4) { n++; const r = S.answer(f(win(C[i]))); if (!r) continue; const first = /منبع: c(\d+)/.exec(r.text); first && +first[1] === i ? hit++ : wrong++; }
  console.log(`${name}: درست ${(100 * hit / n).toFixed(1)}٪ ، غلط ${(100 * wrong / n).toFixed(1)}٪ ، بی‌جواب ${(100 * (n - hit - wrong) / n).toFixed(1)}٪ (n=${n})`);
}
