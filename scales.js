/* مقیاس فازی صفت‌ها: «X از Y گرم‌تر است» ← گراف ترتیب + درجهٔ تعلق ∈ [0,1] ؛ ترین = انتهای مقیاس */
(function (root) {
  function make(c) {
    const { mem, norm, members, show, disp, save } = c, R0 = () => mem.cmp || (mem.cmp = []);
    const nb = w => { const o = new Set(); for (const m of members(w)) for (const a of (mem.ant || {})[m] || []) o.add(norm(a)); return [...o]; };
    function pols(R) {   // قطبیت: هم‌معنی هم‌علامت، متضاد برعکس؛ پایه‌ی نخستین هر مؤلفه = مثبت
      const pol = new Map(), set = (u, p) => members(u).forEach(m => pol.set(m, p));
      for (const r of R) { if (pol.has(r.b)) continue; set(r.b, 1); const q = [r.b];
        while (q.length) { const u = q.shift(); for (const v of nb(u)) if (!pol.has(v)) { set(v, -pol.get(u)); q.push(v); } } }
      return pol;
    }
    function graph(R) {  // یال [پایین، بالا]
      const pol = pols(R), E = [], N = new Set();
      for (const r of R) { const [u, d] = (pol.get(r.b) || 1) > 0 ? [r.hi, r.lo] : [r.lo, r.hi]; E.push([d, u]); N.add(u); N.add(d); }
      for (const w of [...N]) { const p = pol.get(w); if (p) for (const a of nb(w)) { N.add(a); E.push(p > 0 ? [a, w] : [w, a]); } }
      const adj = new Map([...N].map(n => [n, []])), indeg = new Map([...N].map(n => [n, 0])), par = new Map([...N].map(n => [n, n]));
      const f = x => par.get(x) === x ? x : (par.set(x, f(par.get(x))), par.get(x));
      for (const [d, u] of E) { adj.get(d).push(u); indeg.set(u, indeg.get(u) + 1); par.set(f(d), f(u)); }
      const rk = new Map([...N].map(n => [n, 0])), q = [...N].filter(n => !indeg.get(n)); let seen = 0;
      while (q.length) { const x = q.shift(); seen++; for (const y of adj.get(x)) { rk.set(y, Math.max(rk.get(y), rk.get(x) + 1)); indeg.set(y, indeg.get(y) - 1); if (!indeg.get(y)) q.push(y); } }
      const mx = new Map(); for (const n of N) { const k = f(n); mx.set(k, Math.max(mx.get(k) || 0, rk.get(n))); }
      const deg = new Map([...N].map(n => [n, mx.get(f(n)) ? rk.get(n) / mx.get(f(n)) : .5]));
      return { pol, N: [...N], adj, deg, comp: f, cyc: seen < N.size };
    }
    const find = (G, w) => G.N.includes(w) ? w : members(w).find(m => G.N.includes(m));
    const path = (G, a, b) => { const prev = new Map([[a, null]]), q = [a]; while (q.length) { const x = q.shift(); if (x === b) { const p = []; for (let y = b; y; y = prev.get(y)) p.unshift(y); return p; } for (const y of G.adj.get(x) || []) if (!prev.has(y)) { prev.set(y, x); q.push(y); } } return null; };
    const d2 = d => d.toFixed(2), lab = d => d < .1 ? 'خیلی کم' : d < .35 ? 'کم' : d < .65 ? 'متوسط' : d < .9 ? 'زیاد' : 'خیلی زیاد';
    const out = (text, steps) => ({ text, steps, src: 'مقیاس فازی' });
    const chain = p => p.slice().reverse().map(show).join(' > ');
    function teach(hi, lo, b, raw) {
      const R = R0(), [h, l, bb] = [hi, lo, b].map(norm);
      if (h === l) return out('این دو واژه یکی هستند.', ['بررسی']);
      if (R.some(r => r.hi === h && r.lo === l && r.b === bb)) return out('این رابطه از قبل ثبت شده است.', ['بررسی']);
      if (graph([...R, { hi: h, lo: l, b: bb }]).cyc) return out(`⚠️ نمی‌شود: با آموخته‌های قبلی تناقض دارد (دور در ترتیب).`, ['بررسی تناقض: دور در گراف ترتیب']);
      raw.forEach((w, i) => disp[[h, l, bb][i]] = w); R.push({ hi: h, lo: l, b: bb }); save();
      const G = graph(R), same = members(h).includes(l);
      return out(`ثبت شد: «${raw[0]}» از «${raw[1]}» ${raw[2]}‌تر است.` + (same ? `\nنکته: این دو هم‌معنی ثبت شده‌اند؛ آن‌ها را «هم‌معنی نزدیک» با درجهٔ متفاوت حساب می‌کنم.` : '') + `\nدرجه‌ها: ${raw[0]} ${d2(G.deg.get(h))} ، ${raw[1]} ${d2(G.deg.get(l))}`, ['افزودن یال ترتیب', 'بازسازی مقیاس فازی']);
    }
    function compare(x, y, b) {
      const [X, Y, B] = [x, y, b].map(norm), G = graph(R0()), fx = find(G, X), fy = find(G, Y), s = G.pol.get(B) || 1;
      if (!fx && !fy) return null;
      if (!fx || !fy) return out(`«${!fx ? x : y}» در هیچ مقیاسی ثبت نشده؛ نمی‌دانم.`, ['جستجو در مقیاس‌ها']);
      const up = path(G, fy, fx), dn = path(G, fx, fy);   // x بالاتر از y (روی محور)
      const lab2 = (hi, lo) => `${hi} از ${lo} ${b}‌تر است`;
      if (up || dn) { const yes = (s > 0) === !!up, r = out(yes ? `بله، ${lab2(x, y)} (قطعی).` : `نه، ${lab2(y, x)} (قطعی).`, ['زنجیرهٔ ترتیب: ' + chain(up || dn), `قطبیت «${b}»: ${s > 0 ? 'مثبت' : 'منفی (برعکس)'}`]); r.yes = yes; return r; }
      if (G.comp(fx) !== G.comp(fy)) return out('این دو در یک مقیاس نیستند؛ نمی‌دانم.', ['مؤلفه‌های جدا']);
      const dx = G.deg.get(fx), dy = G.deg.get(fy), yes = (dx - dy) * s > 0, r = out(`رابطهٔ قطعی ثبت نشده. حدس فازی: ${yes ? lab2(x, y) : lab2(y, x)} (اطمینان ${d2(Math.abs(dx - dy))}).`, [`درجه‌ها: ${x} ${d2(dx)} ، ${y} ${d2(dy)}`]);
      r.yes = yes; return r;
    }
    function handle(q) {
      if (/[\d۰-۹]/.test(q)) return null;
      const o = q.replace(/\u200c/g, ' ').replace(/[،,؛]/g, ' ').replace(/[؟?!.]+\s*$/, '').replace(/\s+/g, ' ').trim();
      const isQ = /[؟?]\s*$/.test(q.trim()) || /^(?:آ|ا)یا\s/.test(o), P = '^(?:(?:یاد\\s*بگیر|بدان)\\s*:?\\s*)?(?:(?:آ|ا)یا\\s+)?';
      let m;
      if ((m = new RegExp('^(?:یاد\\s*بگیر\\s*:?\\s*)?(\\S+)\\s*[=:]?\\s*با\\s+(\\S+)\\s+هم\\s*معنی\\s+و\\s+متضاد\\s+(\\S+)\\s+است$').exec(o))) {
        const a = c.concept(`هم معنی: ${m[1]} = ${m[2]}`), b = c.concept(`متضاد: ${m[1]} = ${m[3]}`);
        return out(`${a.text}\n${b.text.replace(/^ثبت شد:\s*/, 'ثبت شد: ')}`, ['تحلیل جملهٔ طبیعی', 'هم‌معنی + متضاد']);
      }
      if ((m = new RegExp(P + '(\\S+)\\s+از\\s+(\\S+)\\s+(\\S+?)\\s*تر\\s+(?:است|هست)$').exec(o))) return isQ ? compare(m[1], m[2], m[3]) : teach(m[1], m[2], m[3], [m[1], m[2], m[3]]);
      if ((m = new RegExp(P + '(\\S+)\\s+(\\S+?)\\s*تر\\s+از\\s+(\\S+)\\s+(?:است|هست)$').exec(o))) return isQ ? compare(m[1], m[3], m[2]) : teach(m[1], m[3], m[2], [m[1], m[3], m[2]]);
      if ((m = /^کدام\s+(\S+?)\s*تر\s+(?:است|هست)\s+(\S+)\s+یا\s+(\S+)$/.exec(o))) {
        const r = compare(m[2], m[3], m[1]); if (!r) return null;
        if (r.yes === undefined) return r;
        const [w, l] = r.yes ? [m[2], m[3]] : [m[3], m[2]];
        return out(`${w}؛ ${w} از ${l} ${m[1]}‌تر است${/حدس/.test(r.text) ? ' (حدس فازی)' : ' (قطعی)'}.`, r.steps);
      }
      const G = graph(R0());
      if ((m = /^(\S+?)\s*ترین(?:\s+(?:چیز|واژه|کلمه|صفت))?(?:\s+(?:چیست|کدام(?: است)?))?$/.exec(o))) {
        const b = norm(m[1]), f = find(G, b), s = G.pol.get(b) || 1; if (!f) return null;
        const comp = G.N.filter(n => G.comp(n) === G.comp(f)), ext = comp.reduce((a, n) => s > 0 ? Math.max(a, G.deg.get(n)) : Math.min(a, G.deg.get(n)), s > 0 ? 0 : 1);
        return out(`${m[1]}‌ترین: ${comp.filter(n => G.deg.get(n) === ext).map(show).join('، ')}`, [`مقیاس: ${comp.map(show).join('، ')}`, `انتهای ${s > 0 ? 'بالا' : 'پایین'} مقیاس (درجه ${d2(ext)})`]);
      }
      if ((m = /^(\S+)\s+چقدر\s+(\S+)\s+است$/.exec(o))) {
        const f = find(G, norm(m[1])); if (!f) return null; const s = G.pol.get(norm(m[2])) || 1, d = s > 0 ? G.deg.get(f) : 1 - G.deg.get(f);
        return out(`«${m[1]}» تا درجهٔ ${d2(d)} «${m[2]}» است (${lab(d)}).`, ['درجهٔ تعلق فازی از رتبه در مقیاس', 'برچسب: افراز فازی پنج‌گانه']);
      }
      if ((m = /^مقیاس\s+(\S+)$/.exec(o))) {
        const f = find(G, norm(m[1])); if (!f) return null;
        return out(G.N.filter(n => G.comp(n) === G.comp(f)).sort((a, b) => G.deg.get(b) - G.deg.get(a)).map(n => `${show(n)} (${d2(G.deg.get(n))})`).join(' ≻ '), ['مرتب‌سازی بر اساس درجه']);
      }
      return null;
    }
    return { handle, graph };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = make; else root.FaScales = make;
})(typeof window !== 'undefined' ? window : globalThis);
