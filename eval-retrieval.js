// آزمون تحمل بازیابی در برابر تفاوت‌های نوشتاری (بازتولیدپذیر): node eval-retrieval.js
global.window = global; require('./chunks.js');
const S = require('./bm25.js'), H = require('./hybrid.js'), C = global.CHUNKS;
let seed = 42; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const win = c => c.text.split(/\s+/).slice(4, 12).join(' ');
const ortho = s => s.replace(/ی/g, 'ي').replace(/ک/g, 'ك').replace(/آ/g, 'ا').replace(/\u200c/g, '').replace(/ا(?=\S)/g, m => rnd() < .3 ? 'آ' : m);
const typo = s => s.split(' ').map(w => w.length > 3 && rnd() < .25 ? (i => w.slice(0, i) + w.slice(i + 1))(1 + (rnd() * (w.length - 2) | 0)) : w).join(' ');
const sets = { 'سالم': s => s, 'املای متفاوت': ortho, 'غلط تایپی': typo, 'هر دو': s => typo(ortho(s)) };
const raw = new S.BM25(C.map(c => c.text), s => s.split(/\s+/));
const nrm = new S.BM25(C.map(c => c.text), s => require('./norm.js').tokenize(require('./norm.js').normalizeText(s)));
const hyb = new S.BM25(C.map(c => c.text), s => { const o = H.norm(s).split(/\s+/); return o; });
const top = (sc, k) => Array.from(sc).map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, k).map(x => x[1]);
(async () => {
  const rows = [];
  for (const [name, f] of Object.entries(sets)) {
    seed = 42; const r = { name, A: [0, 0], B: [0, 0], C: [0, 0], D: 0 };
    for (let i = 0; i < C.length; i++) {
      const q = f(win(C[i]));
      for (const [k, m] of [['A', raw], ['B', nrm], ['C', hyb]]) { const t = top(m.scores(q), 5); if (t[0] === i) r[k][0]++; if (t.includes(i)) r[k][1]++; }
      const h = await H.search(q, [], C); if (h && h.text === C[i].text.slice(0, 1200)) r.D++;
    }
    rows.push(r);
  }
  const p = x => (100 * x / C.length).toFixed(1);
  console.log(`N=${C.length} سؤال  (R@1 / R@5)\nشرایط | A خام | B نرمال‌ساز | C نرمال‌ساز+هم‌معنی | D کامل(+زیرواژه+فازی)`);
  for (const r of rows) console.log(`${r.name} | ${p(r.A[0])}/${p(r.A[1])} | ${p(r.B[0])}/${p(r.B[1])} | ${p(r.C[0])}/${p(r.C[1])} | ${p(r.D)}/-`);
})();
