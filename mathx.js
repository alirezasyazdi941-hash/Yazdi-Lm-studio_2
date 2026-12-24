/* ریاضیات گسسته و جبر خطی: محاسبه‌ی دقیق (کسر با BigInt) */
(function (root) {
  const norm = s => String(s).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\u200c/g, ' ').replace(/[؟?]\s*$/, '').replace(/\s+/g, ' ').replace(/ (چند است|چنده|چیست|را حساب کن|حساب کن)$/, '').trim();
  const ans = (text, ...steps) => ({ text, steps, src: 'ریاضی' });
  const abs = x => x < 0n ? -x : x, gcd = (a, b) => b ? gcd(b, a % b) : abs(a);
  const F = (n, d = 1n) => { const g = gcd(n, d) * (d < 0n ? -1n : 1n); return [n / g, d / g]; };
  const sub = (a, b) => F(a[0] * b[1] - b[0] * a[1], a[1] * b[1]), add = (a, b) => sub(a, [-b[0], b[1]]);
  const mul = (a, b) => F(a[0] * b[0], a[1] * b[1]), div = (a, b) => F(a[0] * b[1], a[1] * b[0]);
  const num = s => { const m = /^(-?\d+)(?:\.(\d+))?(?:\/(-?\d+))?$/.exec(String(s).trim()); if (!m || m[3] === '0') throw 0; const dec = m[2] || ''; return F(BigInt(m[1] + dec), 10n ** BigInt(dec.length) * BigInt(m[3] || 1)); };
  const str = f => f[1] === 1n ? String(f[0]) : f[0] + '/' + f[1];
  const show = M => M.map(r => '[' + r.map(str).join(', ') + ']').join('\n');
  function matrix(s) {
    const rows = s.replace(/\s/g, '').replace(/^\[\[|\]\]$/g, '').split(/\],\[/).map(r => r.split(/[,،]/).map(num));
    if (rows.length > 8 || rows.some(r => r.length !== rows[0].length || r.length > 9)) throw 0;
    return rows;
  }
  function reduce(M, cols = M[0].length) {   // حذف گاوس–جردن
    const A = M.map(r => r.slice()); let row = 0, det = F(1n); const piv = [];
    for (let c = 0; c < cols && row < A.length; c++) {
      const p = A.findIndex((r, i) => i >= row && r[c][0]); if (p < 0) continue;
      if (p !== row) [A[p], A[row]] = [A[row], A[p]], det = mul(det, F(-1n));
      det = mul(det, A[row][c]); const k = A[row][c]; A[row] = A[row].map(x => div(x, k));
      A.forEach((r, i) => { if (i !== row && r[c][0]) { const f = r[c]; A[i] = r.map((x, j) => sub(x, mul(f, A[row][j]))); } });
      piv.push(c); row++;
    }
    return { A, piv, rank: row, det: row === M.length && M.length === cols ? det : F(0n) };
  }
  const fact = n => { let r = 1n; for (let i = 2n; i <= n; i++) r *= i; return r; };
  const small = s => { const n = BigInt(s); if (n < 0n || n > 1000n) throw 0; return n; };
  function truth(src) {
    const t = src.replace(/<->|↔/g, '=').replace(/->|→/g, '>').replace(/∧|&&| و /g, '&').replace(/∨|\|\|| یا /g, '|').replace(/¬|~/g, '!').replace(/\s/g, '');
    if (!/^[a-z()&|!>=]+$/.test(t) || /[a-z]{2}/.test(t)) return null;
    const vars = [...new Set(t.match(/[a-z]/g))].sort(); if (vars.length > 4) return null;
    let i = 0, env;
    const atom = () => { const c = t[i++]; if (c === '!') return !atom(); if (c === '(') { const v = iff(); if (t[i++] !== ')') throw 0; return v; } if (!/[a-z]/.test(c || '')) throw 0; return env[c]; };
    const and = () => { let v = atom(); while (t[i] === '&') { i++; const r = atom(); v = v && r; } return v; };
    const or = () => { let v = and(); while (t[i] === '|') { i++; const r = and(); v = v || r; } return v; };
    const imp = () => { const v = or(); if (t[i] !== '>') return v; i++; const r = imp(); return !v || r; };
    const iff = () => { let v = imp(); while (t[i] === '=') { i++; const r = imp(); v = v === r; } return v; };
    const T = x => x ? 'د' : 'ن', rows = []; let yes = 0;
    for (let k = 2 ** vars.length - 1; k >= 0; k--) { env = {}; vars.forEach((v, j) => env[v] = !!(k >> (vars.length - 1 - j) & 1)); i = 0; const r = iff(); if (i !== t.length) throw 0; yes += r; rows.push(vars.map(v => T(env[v])).join(' ') + ' | ' + T(r)); }
    const kind = yes === rows.length ? 'همیشه درست (تاتولوژی)' : !yes ? 'همیشه نادرست (تناقض)' : 'گاهی درست (ممکن)';
    return ans(`${vars.join(' ')} | نتیجه\n${rows.join('\n')}\nنوع گزاره: ${kind}`, 'بررسی همه‌ی سطرهای جدول', 'د = درست ، ن = نادرست');
  }
  function sets(op, a, b) {
    const list = s => [...new Set(s.split(/[,،]/).map(x => x.trim()).filter(Boolean))], A = list(a), B = b === undefined ? null : list(b), S = x => '{' + x.join(', ') + '}';
    if (op === 'مجموعه توانی') { if (A.length > 6) return null; let P = [[]]; for (const x of A) P = P.concat(P.map(p => [...p, x])); return ans(P.map(S).join(' '), `تعداد زیرمجموعه‌ها: 2^${A.length} = ${P.length}`); }
    const r = op === 'اجتماع' ? [...new Set([...A, ...B])] : op === 'اشتراک' ? A.filter(x => B.includes(x)) : A.filter(x => !B.includes(x));
    return ans(`${op}: ${S(r)}`, `تعداد عضو: ${r.length}`);
  }
  function run(t) {
    let m;
    if ((m = /^(?:ترکیب (\d+) از (\d+)|C\((\d+),(\d+)\))$/i.exec(t)) || (m = /^(?:جایگشت (\d+) از (\d+)|P\((\d+),(\d+)\))$/i.exec(t))) {
      const n = small(m[1] || m[3]), k = small(m[2] || m[4]), comb = /^(ترکیب|C)/i.test(t); if (k > n) return ans('در این فرمول k نمی‌تواند از n بزرگ‌تر باشد.');
      const r = fact(n) / fact(n - k) / (comb ? fact(k) : 1n); return ans(String(r), comb ? 'C(n,k) = n! / (k!(n−k)!)' : 'P(n,k) = n! / (n−k)!');
    }
    if ((m = /^(?:(\d+) ?!|(\d+) فاکتوریل|فاکتوریل (\d+))$/.exec(t))) { const n = small(m[1] || m[2] || m[3]); return ans(String(fact(n)), `${n}!`); }
    if ((m = /^(ب ?م ?م|ک ?م ?م) (\d+) (?:و )?(\d+)$/.exec(t))) { const a = BigInt(m[2]), b = BigInt(m[3]), g = gcd(a, b); return ans(String(m[1][0] === 'ب' ? g : g ? a / g * b : 0n), 'الگوریتم اقلیدس', `ب‌م‌م = ${g}`); }
    if ((m = /^(-?\d+) (?:به )?(?:پیمانه|mod) (\d+)$/i.exec(t))) { const n = BigInt(m[2]); if (!n) return null; return ans(String((BigInt(m[1]) % n + n) % n), 'باقی‌مانده‌ی نامنفی'); }
    if ((m = /^(?:تجزیه (\d+)|آیا (\d+) (?:عدد )?اول است|(\d+) (?:عدد )?اول است)$/.exec(t))) {
      let n = Number(m[1] || m[2] || m[3]); if (n < 2 || n > 1e12) return null; const o = n, f = [];
      for (let p = 2; p * p <= n; p++) while (n % p === 0) f.push(p), n /= p; if (n > 1) f.push(n);
      return ans(m[1] ? `${o} = ${f.join(' × ')}` : f.length === 1 ? `بله، ${o} اول است.` : `نه، ${o} = ${f.join(' × ')}`, 'تقسیم آزمایشی تا جذر عدد');
    }
    if ((m = /^جدول (?:درستی|ارزش) (.+)$/.exec(t))) return truth(m[1]);
    if ((m = /^(اجتماع|اشتراک|تفاضل) \{(.*?)\} (?:و )?\{(.*?)\}$/.exec(t))) return sets(m[1], m[2], m[3]);
    if ((m = /^مجموعه توانی \{(.*?)\}$/.exec(t))) return sets('مجموعه توانی', m[1]);
    if ((m = /^(دترمینان|وارون|معکوس|رتبه|ترانهاده) (\[\[.+\]\])$/.exec(t))) {
      const M = matrix(m[2]), op = m[1], square = M.length === M[0].length;
      if (op === 'ترانهاده') return ans(show(M[0].map((_, j) => M.map(r => r[j]))), 'سطرها ستون می‌شوند');
      if (op === 'رتبه') return ans('رتبه = ' + reduce(M).rank, 'حذف گاوسی و شمارش محورها');
      if (!square) return ans('این عمل فقط برای ماتریس مربعی تعریف می‌شود.');
      if (op === 'دترمینان') return ans('دترمینان = ' + str(reduce(M).det), 'حذف گاوسی با کسر دقیق');
      const n = M.length, R = reduce(M.map((r, i) => [...r, ...r.map((_, j) => F(i === j ? 1n : 0n))]), n);
      return R.rank < n ? ans('وارون ندارد (دترمینان صفر است).') : ans(show(R.A.map(r => r.slice(n))), 'گاوس–جردن روی [A | I]');
    }
    if ((m = /^ضرب (\[\[.+?\]\]) (?:در |و )?(\[\[.+\]\])$/.exec(t))) {
      const A = matrix(m[1]), B = matrix(m[2]); if (A[0].length !== B.length) return ans('ضرب ممکن نیست: ستون‌های اولی باید با سطرهای دومی برابر باشد.');
      return ans(show(A.map(r => B[0].map((_, j) => r.reduce((s, x, k) => add(s, mul(x, B[k][j])), F(0n))))), 'سطر در ستون');
    }
    if ((m = /^(?:حل )?دستگاه:? (.+)$/.exec(t))) {
      const names = [...new Set(m[1].match(/[a-z]/g))].sort();
      const rows = m[1].split(/[;؛\n]| و /).filter(x => x.trim()).map(eq => {
        const sides = eq.replace(/\s/g, '').split('='); if (sides.length !== 2) throw 0;
        const coef = names.map(() => F(0n)), terms = sides[0].match(/[+-]?[^+-]+/g); if (!terms || terms.join('') !== sides[0]) throw 0;
        for (const term of terms) { const q = /^([+-]?)(\d+(?:\.\d+)?(?:\/\d+)?)?\*?([a-z])$/.exec(term); if (!q) throw 0; const j = names.indexOf(q[3]); coef[j] = add(coef[j], mul(num(q[2] || '1'), F(q[1] === '-' ? -1n : 1n))); }
        return [...coef, num(sides[1])];
      });
      const R = reduce(rows, names.length);
      if (R.A.slice(R.rank).some(r => r[names.length][0])) return ans('دستگاه جواب ندارد.', 'حذف گاوسی به تناقض رسید');
      if (R.rank < names.length) return ans('دستگاه بی‌نهایت جواب دارد.', `رتبه ${R.rank} کمتر از تعداد مجهول ${names.length}`);
      return ans(names.map((v, i) => `${v} = ${str(R.A[i][names.length])}`).join('\n'), 'گاوس–جردن با کسر دقیق');
    }
    return null;
  }
  function solve(q) { try { return run(norm(q)); } catch { return null; } }
  const help = 'در ریاضی این‌ها را دقیق حساب می‌کنم:\nترکیب 10 از 3\nجایگشت 5 از 2\nب م م 48 18\n17 به پیمانه 5\nتجزیه 360\nجدول درستی p -> q\nاشتراک {1,2,3} و {2,3,4}\nدترمینان [[1,2],[3,4]]\nوارون [[2,1],[1,1]]\nحل دستگاه 2x+y=5; x-y=1';
  const api = { solve, help };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MATHX = api;
})(typeof window !== 'undefined' ? window : globalThis);
