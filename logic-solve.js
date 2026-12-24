/* ماژول ۴ — اثبات‌گر: زمینی‌سازی سورها + Tseitin + DPLL */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const F = node ? require('./logic-form.js') : root.LogicForm;

  /* سورها را با ثابت‌ها باز می‌کند؛ هر «وجود دارد» یک شاهد تازه می‌گیرد (اسکولم).
     sign = قطبیت گره؛ سور داخل نفی نقشش برعکس می‌شود. */
  function ground(formulas, extra = []) {
    const consts = new Set(extra); let n = 0;
    for (const f of formulas) for (const a of F.atoms(f)) a.slice(2).forEach(t => { if (t !== '$x' && t !== '') consts.add(t); });
    const skolem = formulas.map(f => {
      const isE = f[0] === 'E' || (f[0] === '!' && f[1][0] === 'A');
      if (!isE) return null;
      const c = 'نمونه' + (++n); consts.add(c); return c;
    });
    if (!consts.size) consts.add('دلخواه');
    return formulas.map((f, i) => {
      if (f[0] === 'A') return F.and([...consts].map(c => F.bind(f[1], c)));
      if (f[0] === 'E') return F.bind(f[1], skolem[i]);
      if (f[0] === '!' && f[1][0] === 'A') return F.not(F.bind(f[1][1], skolem[i]));
      if (f[0] === '!' && f[1][0] === 'E') return F.and([...consts].map(c => F.not(F.bind(f[1][1], c))));
      return f;
    });
  }

  /* بدیهیات مقایسه: نابازتابی، نامتقارن، متعدی */
  function orderAxioms(formulas) {
    const rel = {};
    for (const f of formulas) for (const [, name, a, b] of F.atoms(f)) if (name[0] === '>') (rel[name] = rel[name] || new Set()).add(a).add(b);
    const out = [];
    for (const [r, set] of Object.entries(rel)) {
      const E = [...set], P = (a, b) => F.p(r, a, b);
      if (E.length > 14) throw Error('limit');
      for (const a of E) { out.push(F.not(P(a, a))); for (const b of E) for (const c of E) if (a !== b && b !== c) out.push(F.imp(F.and([P(a, b), P(b, c)]), P(a, c))); }
    }
    return out;
  }

  /* خروجی: null = ناسازگار ، وگرنه یک مدل {کلید: درست/نادرست} */
  function satisfy(formulas) {
    const id = new Map(), clauses = []; let n = 0, steps = 0;
    const enc = f => {
      if (f[0] === 'p') { const k = JSON.stringify(f); if (!id.has(k)) id.set(k, ++n); return id.get(k); }
      if (f[0] === '!') return -enc(f[1]);
      if (f[0] === '>') return enc(['|', ['!', f[1]], f[2]]);
      if (f[0] === '^') return -enc(['=', f[1], f[2]]);
      const x = f.slice(1).map(enc), o = ++n;
      if (f[0] === '&') { x.forEach(l => clauses.push([-o, l])); clauses.push([o, ...x.map(l => -l)]); }
      else if (f[0] === '|') { x.forEach(l => clauses.push([o, -l])); clauses.push([-o, ...x]); }
      else { const [p, q] = x; clauses.push([-o, -p, q], [-o, p, -q], [o, p, q], [o, -p, -q]); }
      return o;
    };
    formulas.forEach(f => { const l = enc(f); clauses.push([l]); });
    function dpll(as) {
      if (++steps > 20000) throw Error('limit');
      for (let changed = true; changed;) {
        changed = false;
        for (const c of clauses) {
          let free = 0, count = 0, sat = false;
          for (const l of c) { const v = as[Math.abs(l)]; if (v === undefined) free = l, count++; else if (v === l > 0) { sat = true; break; } }
          if (sat) continue;
          if (!count) return null;
          if (count === 1) as[Math.abs(free)] = free > 0, changed = true;
        }
      }
      let p = 1; while (p <= n && as[p] !== undefined) p++;
      if (p > n) return as;
      for (const t of [false, true]) { const next = as.slice(); next[p] = t; const r = dpll(next); if (r) return r; }
      return null;
    }
    const model = dpll([]);
    return model && Object.fromEntries([...id].map(([k, i]) => [k, model[i]]));
  }

  const check = list => { const g = ground(list); return satisfy([...g, ...orderAxioms(g)]); };

  /* کوچک‌ترین مجموعهٔ مقدمه‌هایی که هنوز نتیجه را ثابت می‌کند */
  function core(premises, negGoal) {
    let keep = premises.map((_, i) => i);
    for (const i of keep.slice()) { const rest = keep.filter(j => j !== i); if (!check([...rest.map(j => premises[j]), negGoal])) keep = rest; }
    return keep;
  }

  const api = { check, core };
  if (node) module.exports = api; else root.LogicSolve = api;
})(typeof window !== 'undefined' ? window : globalThis);
