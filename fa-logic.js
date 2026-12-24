/* ماژول ۳: نقش‌ها ← منطق مرتبه اول + استدلال زبان طبیعی (پیش‌فرض/استثنا، وجهی، زمانی، علی، «فقط»، «بیشتر») */
(function (root) {
  const L = root.FaLex || require('./fa-lex.js');
  const P = root.FaParse || require('./fa-parse.js');
  const R = root.REASON || require('./reason.js');
  const canon = w => root.HYB ? root.HYB.canon(w) : w;
  const atom = (p, ...a) => ({ p: canon(p), a }), not = x => ({ op: '!', x: [x] }), op = (o, x) => x.length === 1 && o !== '>' ? x[0] : { op: o, x };

  function clauseLogic(c, ctx, v) {
    const one = s => {
      const me = v || s.ref, out = s.facts.map(([f, of]) => atom(f, of || me));
      let body;
      if (c.compare) body = atom('>' + c.compare, v && c.a === s.ref ? v : c.a, c.b);
      else if (c.temporal) body = atom('~' + c.temporal, v && c.a === s.ref ? v : c.a, c.b);
      else if (c.pred.copula) {
        const tail = c.comps.map(([pr, n]) => atom((c.attr ? c.attr.ref + ' ' : '') + pr, me, n.ref));
        body = tail.length ? op('&', tail) : atom(c.attr.ref, me);
        if (c.attr && c.attr.head && c.attr.ref !== c.attr.head) body = op('&', [body, atom(c.attr.head, me)]);
      } else {
        const args = [me], tags = [];
        if (c.object) args.push(c.object.ref), tags.push('را');
        for (const [pr, n] of c.comps) args.push(n.ref), tags.push(pr);
        body = atom([c.pred.lemma, ...tags].join(' '), ...args);
        if (tags.length) ctx.weaken.add(JSON.stringify([body.p, c.pred.lemma]));
      }
      return { facts: out, body: c.neg ? not(body) : body };
    };
    const parts = c.subjects.map(one);
    return { facts: parts.flatMap(x => x.facts), body: op(c.join === 'یا' ? '|' : '&', parts.map(x => x.body)) };
  }

  function compound(text, ctx, v) {
    for (const [sep, o] of [[' یا ', '|'], [' و ', '&']]) {
      const parts = text.split(sep);
      if (parts.length > 1 && P.predicate(parts[0].split(' '))) {
        const xs = parts.map(x => compound(x, ctx, v));
        return xs.includes(null) ? null : op(o, xs);
      }
    }
    const keep = ctx.last; if (v) ctx.last = v;
    const c = P.clause(text, ctx); if (v) ctx.last = keep;
    if (!c) return null;
    const r = clauseLogic(c, ctx, v);
    ctx.parsed.push(c);
    if (!c.subjects[0].implied && !v) ctx.last = c.subjects[0].ref;
    for (const s of c.subjects) if (!s.det) ctx.names.add(s.ref);
    for (const s of [c.object, ...(c.comps || []).map(x => x[1])]) if (s) ctx.names.add(s.ref);
    return op('&', [...r.facts, r.body]);
  }

  function sentence(s, ctx) {
    let m;
    if ((m = /^(?:اگر|چنانچه|در صورتی که) (.+?)(?:،| انگاه | ,| پس ) ?(.+)$/.exec(s))) {
      const a = compound(m[1], ctx), b = a && compound(m[2], ctx);
      return b && op('>', [a, b]);
    }
    if ((m = /^(?:هر ?کسی?|کسی) که (.+?)(?:،| انگاه) ?(.+)$/.exec(s))) {
      const a = compound(m[1], ctx, 'x'), b = a && compound(m[2], ctx, 'x');
      return b && { all: op('>', [a, b]) };
    }
    // فقط / تنها: «فقط A ها B هستند» ⇒ ∀x (B(x) → A(x))
    if ((m = /^(?:فقط|تنها) (\S+) (.+)$/.exec(s))) {
      const cls = m[1].replace(/(.{3,}?)ی$/, (m0, a) => /(ماه|صندل|کشت)$/.test(a) ? m0 : a);
      const body = compound(cls + ' ' + m[2], ctx, 'x');
      if (body) return { all: op('>', [body, atom(cls, 'x')]), only: true };
    }
    const w = s.split(' '), q = L.ALL.has(w[0]) ? 'all' : L.SOME.has(w[0]) ? 'some' : L.NO.has(w[0]) ? 'no' : null;
    if (!q) return compound(s, ctx);
    const cls = w[1].replace(/(.{3,}?)ی$/, (m0, a) => /(ماه|صندل|کشت)$/.test(a) ? m0 : a);
    let rest = w.slice(2).join(' '), rel = null;
    if ((m = /^که (.+?)،? (\S+(?: \S+)?)$/.exec(rest))) {
      rel = compound(m[1], ctx, 'x'); rest = m[2];
      if (!rel) return null;
    }
    const body = compound(cls + ' ' + rest, ctx, 'x'); if (!body) return null;
    const is = rel ? op('&', [atom(cls, 'x'), rel]) : atom(cls, 'x');
    if (q === 'some') return { some: op('&', [is, body]) };
    return { all: op('>', [is, q === 'no' && body.op !== '!' ? not(body) : body]) };
  }

  const bind = (f, d) => f.p ? { p: f.p, a: f.a.map(x => x === 'x' ? d : x) } : { op: f.op, x: f.x.map(y => bind(y, d)) };
  const key = f => f.p + '(' + f.a.join('،') + ')';
  const lower = f => f.p ? key(f) : [f.op, ...f.x.map(lower)];
  const show = f => f.all ? '∀x: ' + show(f.all) : f.some ? '∃x: ' + show(f.some) : f.p ? (f.p[0] === '>' ? `${f.a[0]} > ${f.a[1]} (${f.p.slice(1)})` : f.p[0] === '~' ? `${f.a[0]} ${f.p.slice(1)} ${f.a[1]}` : key(f)) : f.op === '!' ? '¬' + show(f.x[0]) : '(' + f.x.map(show).join({ '&': ' ∧ ', '|': ' ∨ ', '>': ' → ' }[f.op]) + ')';

  function parse(text) {
    const ctx = { last: null, names: new Set(), weaken: new Set(), parsed: [] };
    const out = L.norm(text).split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean).map(s => {
      const ask = /[؟?]$/.test(s) || /^ایا /.test(s);
      const clean = s.replace(/[؟?]/g, '').replace(/^ایا /, '').trim();
      const who = ask && /^(چه کسی|چه کسانی|کی) /.exec(clean);
      const before = new Set(ctx.names);
      const f = sentence(who ? clean.replace(who[0], 'علی ') : clean, ctx);
      if (who) ctx.names = before;
      const modality = L.detectModality ? L.detectModality(s) : { strength: 'factual', tags: [] };
      return { s, ask, who: !!who, f, modality };
    });
    return { items: out, ctx };
  }

  function axioms(atoms, ctx) {
    const out = [], rel = new Map();
    for (const k of atoms.values()) {
      for (const w of ctx.weaken) {
        const [full, bare] = JSON.parse(w);
        if (k.p === canon(full)) out.push(['>', key(k), key(atom(bare, k.a[0]))]);
      }
      if (k.p[0] === '>') (rel.get(k.p) || rel.set(k.p, new Set()).get(k.p)).add(k.a[0]).add(k.a[1]);
      const anti = root.HYB ? root.HYB.antonyms(k.p).list.map(x => canon(x[0])) : [];
      for (const q of anti) out.push(['>', key(k), ['!', key({ p: q, a: k.a })]]);
    }
    for (const [p, set] of rel) {
      const E = [...set].slice(0, 10), k = (a, b) => key({ p, a: [a, b] });
      for (const a of E) for (const b of E) {
        out.push(['!', ['&', k(a, b), k(b, a)]]);
        for (const c of E) out.push(['>', ['&', k(a, b), k(b, c)], k(a, c)]);
      }
    }
    return out;
  }

  function prove(premises, goal, ctx) {
    const domain = new Set([...ctx.names, 'دلخواه']);
    const ground = f => f.all ? ['&', ...[...domain].map(d => lower(bind(f.all, d)))] : f.some ? ['|', ...[...domain].map(d => lower(bind(f.some, d)))] : lower(f);
    premises.forEach((f, i) => { if (f.some) domain.add('نمونه' + i); });
    const cons = premises.map((f, i) => f.some ? lower(bind(f.some, 'نمونه' + i)) : ground(f));
    const g = goal.all ? lower(bind(goal.all, 'دلخواه')) : ground(goal);
    const atoms = new Map(), collect = f => f.p ? atoms.set(key(f), f) : f.x.forEach(collect);
    for (const f of [...premises, goal]) for (const d of domain) collect(f.p || f.op ? f : bind(f.all || f.some, d));
    const base = [...cons, ...axioms(atoms, ctx)];
    if (!R.solver(base)) return 'contradiction';
    return !R.solver([...base, ['!', g]]) ? 'yes' : !R.solver([...base, g]) ? 'no' : 'unknown';
  }

  /* ---- استدلال زبان طبیعی فراتر از منطق مرتبه اول ---- */
  function stemCls(w) {
    return String(w || '').trim().replace(/گان$/g, 'ه').replace(/(ها|های|ی)$/g, '').trim();
  }
  function normPred(p) {
    return L.norm(String(p || '')).replace(/[؟?.!]+$/g, '').replace(/\s+(است|هست|هستند|می ?کند|می ?کنند)$/g, '').trim();
  }
  function negPred(p) {
    const t = normPred(p);
    if (/^(نمی|ن)/.test(t)) return { base: t.replace(/^نمی ?|^ن(?=[آ-ی]{2,})/, '').trim(), neg: true };
    if (/(نیست|نیستند|نمیکند|نمیکنند)$/.test(t)) return { base: t.replace(/\s*(نیست|نیستند|نمیکند|نمیکنند)$/, '').trim(), neg: true };
    return { base: t, neg: false };
  }

  // ۱) استدلال پیش‌فرض و استثنا (Defeasible / Non-monotonic Reasoning)
  function defeasible(text) {
    const sents = L.norm(text).split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean);
    if (sents.length < 2) return null;
    const goalRaw = sents[sents.length - 1];
    if (!/[؟?]$|^ایا /.test(goalRaw)) return null;
    if (!/(معمولا|غالبا|اکثرا|اغلب|عموما|پیش ?فرض|مگر این ?که)/.test(text)) return null;

    const defaults = []; // { cls, pred, neg }
    const isa = new Map(); // entity -> Set(cls)
    const facts = new Map(); // entity|pred -> boolean

    for (const s of sents.slice(0, -1)) {
      let m;
      if ((m = /^(?:معمولا|غالبا|اکثرا|اغلب|عموما)\s+(\S+)\s+(.+)$/.exec(s))) {
        const np = negPred(m[2]);
        defaults.push({ cls: stemCls(m[1]), pred: np.base, neg: np.neg, raw: s });
      } else if ((m = /^(\S+)\s+(\S+)\s+(است|هست)$/.exec(s))) {
        const e = m[1], c = stemCls(m[2]);
        if (!isa.has(e)) isa.set(e, new Set());
        isa.get(e).add(c);
      } else if ((m = /^(\S+)\s+(.+)$/.exec(s))) {
        const e = m[1];
        const np = negPred(m[2]);
        facts.set(e + '|' + np.base, !np.neg);
      }
    }
    if (!defaults.length) return null;

    const qClean = goalRaw.replace(/[؟?]/g, '').replace(/^ایا /, '').trim();
    const gm = /^(\S+)\s+(.+)$/.exec(qClean);
    if (!gm) return null;
    const entity = gm[1], qPred = negPred(gm[2]);

    const steps = [];
    // ۱. بررسی واقعیت صریح (اولویت بر قاعده پیش‌فرض — Exception Override)
    const fk = entity + '|' + qPred.base;
    if (facts.has(fk)) {
      const val = facts.get(fk);
      const ans = qPred.neg ? !val : val;
      steps.push(`قاعدهٔ Exception Override: واقعیت صریح برای «${entity}» بر قاعدهٔ پیش‌فرض غلبه می‌کند`);
      return {
        text: ans ? '**بله.** (طبق واقعیت صریح؛ استثنا بر قاعدهٔ پیش‌فرض)' : '**نه.** (واقعیت صریح قاعدهٔ پیش‌فرض را نقض/استثنا می‌کند)',
        steps,
        src: 'استدلال غیرمونوتون (پیش‌فرض/استثنا)',
        mode: 'defeasible',
        confidence: 0.94
      };
    }

    // ۲. بررسی استنتاج از قاعده پیش‌فرض با زنجیره عضویت
    const classes = isa.get(entity) || new Set();
    for (const d of defaults) {
      if (classes.has(d.cls) && (qPred.base.includes(d.pred) || d.pred.includes(qPred.base))) {
        const ans = qPred.neg ? d.neg : !d.neg;
        steps.push(`قاعدهٔ پیش‌فرض: ${d.raw}`);
        steps.push(`عضویت: ${entity} ∈ ${d.cls}`);
        steps.push('استنتاج قابل نقض (Defeasible Modus Ponens)؛ در صورت نبود استثنا معتبر است');
        return {
          text: ans ? '**بله (به‌صورت پیش‌فرض و قابل نقض).** استثنایی ذکر نشده است.' : '**نه (به‌صورت پیش‌فرض و قابل نقض).**',
          steps,
          src: 'استدلال غیرمونوتون (پیش‌فرض/استثنا)',
          mode: 'defeasible',
          confidence: 0.78
        };
      }
    }
    return null;
  }

  // ۲) استدلال زمانی متعدی (قبل از / بعد از / همزمان با)
  function temporal(text) {
    const sents = L.norm(text).split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean);
    if (sents.length < 2) return null;
    const goalRaw = sents[sents.length - 1];
    if (!/(قبل از|پیش از|بعد از|پس از|زودتر از|دیرتر از|همزمان با)/.test(text)) return null;

    const edges = new Map(); // a -> Set(b) meaning a < b (a earlier than b)
    const eq = new Map();
    const addLt = (a, b) => { if (!edges.has(a)) edges.set(a, new Set()); edges.get(a).add(b); };
    const addEq = (a, b) => { if (!eq.has(a)) eq.set(a, new Set()); eq.get(a).add(b); if (!eq.has(b)) eq.set(b, new Set()); eq.get(b).add(a); };
    const steps = [];

    for (const s of sents.slice(0, -1)) {
      let m;
      if ((m = /^(\S+)\s+(?:قبل از|پیش از|زودتر از)\s+(\S+)/.exec(s))) { addLt(m[1], m[2]); steps.push(`ترتیب زمانی: ${m[1]} ≺ ${m[2]}`); }
      else if ((m = /^(\S+)\s+(?:بعد از|پس از|دیرتر از)\s+(\S+)/.exec(s))) { addLt(m[2], m[1]); steps.push(`ترتیب زمانی: ${m[2]} ≺ ${m[1]}`); }
      else if ((m = /^(\S+)\s+همزمان با\s+(\S+)/.exec(s))) { addEq(m[1], m[2]); steps.push(`همزمانی: ${m[1]} = ${m[2]}`); }
    }
    if (!edges.size && !eq.size) return null;

    const canReach = (src, dst) => {
      const seen = new Set([src]), stack = [src];
      while (stack.length) {
        const cur = stack.pop();
        if (cur === dst && cur !== src) return true;
        for (const nxt of edges.get(cur) || []) if (!seen.has(nxt)) { seen.add(nxt); stack.push(nxt); }
        for (const nxt of eq.get(cur) || []) if (!seen.has(nxt)) { seen.add(nxt); stack.push(nxt); }
      }
      return false;
    };

    const g = goalRaw.replace(/[؟?]/g, '').replace(/^ایا /, '').trim();
    let m;
    if ((m = /^(\S+)\s+(قبل از|پیش از|زودتر از|بعد از|پس از|دیرتر از)\s+(\S+)/.exec(g))) {
      const isBefore = /^(قبل|پیش|زودتر)/.test(m[2]);
      const a = isBefore ? m[1] : m[3], b = isBefore ? m[3] : m[1];
      const fwd = canReach(a, b), bwd = canReach(b, a);
      steps.push('قاعده: Temporal Transitivity (تعدی زمانی)');
      if (fwd && bwd) return { text: 'ترتیب زمانی مقدمه‌ها **تناقض** دارد.', steps, src: 'استدلال زمانی', mode: 'temporal', confidence: 0.95 };
      if (fwd) return { text: '**بله.** طبق تعدی ترتیب زمانی نتیجه می‌شود.', steps, src: 'استدلال زمانی', mode: 'temporal', confidence: 0.93 };
      if (bwd) return { text: '**نه.** خلاف این ترتیب زمانی نتیجه می‌شود.', steps, src: 'استدلال زمانی', mode: 'temporal', confidence: 0.93 };
      return { text: '**نمی‌دانم.** ترتیب زمانی این دو از مقدمه‌ها مشخص نیست.', steps, src: 'استدلال زمانی', mode: 'temporal', confidence: 0.45 };
    }
    return null;
  }

  // ۳) استدلال علی و زنجیره‌های علت و معلول
  function causal(text) {
    const sents = L.norm(text).split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean);
    if (sents.length < 2) return null;
    if (!/(باعث|موجب|منجر به|سبب)/.test(text)) return null;

    const cleanTerm = s => s.replace(/\s*(می ?شود|شد|است|می ?گردد|گردد)\s*$/g, '').trim();
    const graph = new Map();
    const steps = [];
    for (const s of sents.slice(0, -1)) {
      const m = /^(.+?)\s+(?:باعث|موجب|سبب|منجر به)\s+(.+)$/.exec(s);
      if (!m) continue;
      const a = cleanTerm(m[1]), b = cleanTerm(m[2]);
      if (!graph.has(a)) graph.set(a, new Set());
      graph.get(a).add(b);
      steps.push(`رابطه علی: «${a}» ⇒ «${b}»`);
    }
    if (!graph.size) return null;

    const g = sents[sents.length - 1].replace(/[؟?]/g, '').replace(/^ایا /, '').trim();
    const gm = /^(.+?)\s+(?:باعث|موجب|سبب|منجر به)\s+(.+)$/.exec(g);
    if (!gm) return null;
    const src = cleanTerm(gm[1]), dst = cleanTerm(gm[2]);
    // BFS
    const q = [[src, [src]]], seen = new Set([src]);
    while (q.length) {
      const [cur, path] = q.shift();
      for (const nxt of graph.get(cur) || []) {
        if (nxt === dst || nxt.includes(dst) || dst.includes(nxt)) {
          steps.push('زنجیره علی (Causal Chain): ' + [...path, nxt].join(' → '));
          return { text: '**بله.** زنجیرهٔ علیِ مستقیم از مقدمه‌ها به دست آمد:\n' + [...path, nxt].join(' → '), steps, src: 'استدلال علی', mode: 'causal', confidence: 0.89 };
        }
        if (!seen.has(nxt)) { seen.add(nxt); q.push([nxt, [...path, nxt]]); }
      }
    }
    return { text: '**نمی‌دانم.** مسیر علی بین این دو در مقدمه‌ها نیست.', steps, src: 'استدلال علی', mode: 'causal', confidence: 0.42 };
  }

  // ۴) استدلال وجهی (ضرورت □ / امکان ◇ / احتمال)
  function modal(text) {
    const sents = L.norm(text).split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean);
    if (sents.length < 2) return null;
    if (!/(ضرورتا|الزاما|حتما|شاید|ممکن است|احتمالا|باید)/.test(text)) return null;
    const goalRaw = sents[sents.length - 1];
    if (!/[؟?]$|^ایا /.test(goalRaw)) return null;

    const facts = new Map(); // norm sentence core -> 'necessary'|'possible'|'factual'
    const rules = []; // { a, b, mod }
    const stripMod = s => L.norm(s)
      .replace(/^(حتما|قطعا|ضرورتا|الزاما|شاید|احتمالا|ممکن است)\s+/g, '')
      .replace(/\s*(است|می ?شود|شود|باشد|می ?گردد|گردد)$/g, '')
      .replace(/\s+(?:ن?می|ب)([آ-ی]{2,})$/g, ' $1')
      .trim();
    const steps = [];

    for (const s of sents.slice(0, -1)) {
      const mod = L.detectModality(s).strength;
      const cond = /^(?:اگر|چنانچه)\s+(.+?)\s*[،,]\s*(.+)$/.exec(s);
      if (cond) {
        rules.push({ a: stripMod(cond[1]), b: stripMod(cond[2]), mod });
        steps.push(`قاعده وجهی (${mod === 'possible' ? '◇' : '□'}): ${cond[1]} → ${cond[2]}`);
      } else {
        const core = stripMod(s);
        facts.set(core, mod);
        steps.push(`مقدمه (${mod === 'possible' ? '◇' : mod === 'necessary' ? '□' : '•'}): ${core}`);
      }
    }
    if (!rules.length) return null;

    const gCore = stripMod(goalRaw.replace(/[؟?]/g, '').replace(/^ایا /, ''));
    const combine = (m1, m2) => (m1 === 'possible' || m2 === 'possible') ? 'possible' : 'necessary';
    const derived = new Map(facts);
    for (let i = 0; i < 4; i++) {
      for (const r of rules) {
        if (derived.has(r.a) && !derived.has(r.b)) {
          const m = combine(derived.get(r.a), r.mod);
          derived.set(r.b, m);
          steps.push(`Modal K: ${r.a} (${derived.get(r.a)}) و قاعده (${r.mod}) ⇒ ${r.b} (${m})`);
        }
      }
    }
    if (derived.has(gCore)) {
      const m = derived.get(gCore);
      return m === 'possible'
        ? { text: '**ممکن است / احتمالاً بله (◇).** چون یکی از مقدمه‌ها یا قواعد احتمالی/وجهی است.', steps, src: 'استدلال وجهی', mode: 'modal', confidence: 0.68 }
        : { text: '**بله، ضرورتاً (□).** از مقدمه‌ها و قواعد ضروری نتیجه می‌شود.', steps, src: 'استدلال وجهی', mode: 'modal', confidence: 0.92 };
    }
    return null;
  }

  function nlReason(q) {
    return defeasible(q) || temporal(q) || causal(q) || modal(q);
  }

  const TEXT = {
    yes: '**بله.** از مقدمه‌ها نتیجه می‌شود.',
    no: '**نه.** خلافش از مقدمه‌ها نتیجه می‌شود.',
    unknown: '**نمی‌دانم.** از این مقدمه‌ها نتیجه نمی‌شود.',
    contradiction: 'مقدمه‌ها **تناقض** دارند.'
  };

  function solve(q) {
    try {
      // اول بررسی استدلال‌های زبان طبیعی فراتر از FOL (پیش‌فرض/استثنا، زمانی، علی، وجهی)
      const nlr = nlReason(q);
      if (nlr) return nlr;

      const { items, ctx } = parse(q), goal = items[items.length - 1];
      if (!goal || !goal.ask || items.length < 2 || items.some(x => !x.f)) return null;
      const premises = items.slice(0, -1).map(x => x.f);
      const steps = items.map(x => (x.ask ? 'پرسش: ' : 'فهمیدم: ') + show(x.f));
      const src = 'تجزیه و منطق';
      if (goal.who) {
        const sub = (f, n) => f.p ? { p: f.p, a: f.a.map(x => x === 'علی' ? n : x) } : { op: f.op, x: f.x.map(y => sub(y, n)) };
        const found = [...ctx.names].filter(n => prove(premises, sub(goal.f, n), ctx) === 'yes');
        return { text: found.length ? '**' + found.join('، ') + '**' : TEXT.unknown, steps, src, mode: 'fol', confidence: found.length ? 0.9 : 0.45 };
      }
      const verdict = prove(premises, goal.f, ctx);
      const conf = verdict === 'unknown' ? 0.45 : verdict === 'contradiction' ? 0.92 : 0.91;
      return { text: TEXT[verdict], steps, src, mode: 'fol', confidence: conf };
    } catch { return null; }
  }

  function explain(text) {
    const { items, ctx } = parse(text);
    const roles = c => c.compare
      ? `مقایسه: ${c.a} > ${c.b} (${c.compare})`
      : c.temporal
        ? `زمانی: ${c.a} ${c.temporal} ${c.b}`
        : [
          `نهاد: ${c.subjects.map(s => s.ref).join(' ، ')}${c.subjects[0].implied ? ' (از قبل)' : ''}`,
          c.object && 'مفعول: ' + c.object.ref,
          ...c.comps.map(([p, n]) => `متمم: ${p} ${n.ref}`),
          c.attr && 'مسند: ' + c.attr.ref,
          `فعل: ${c.pred.copula ? 'ربطی' : c.pred.lemma}${c.neg ? ' (منفی)' : ''}`,
          c.modality?.tags?.length && 'وجهیت: ' + c.modality.tags.join('، ')
        ].filter(Boolean).join('\n');
    const body = ctx.parsed.map(roles).join('\n\n');
    const forms = items.map(x => x.f ? show(x.f) : '⚠️ نفهمیدم: ' + x.s).join('\n');
    return { text: (body ? body + '\n\n' : '') + 'منطق:\n' + forms, steps: ['نرمال‌سازی و صرف فعل', 'تعیین نقش‌ها و وجهیت', 'تبدیل به منطق'], src: 'تجزیه و منطق' };
  }

  function chat(q) {
    const m = /^\s*(تجزیه(?: کن)?|منطق)\s*:\s*([\s\S]+)$/.exec(q);
    if (!m) return null;
    return m[1] === 'منطق' ? solve(m[2]) || explain(m[2]) : explain(m[2]);
  }

  const api = { parse, solve, explain, chat, show, nlReason, defeasible, temporal, causal, modal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
