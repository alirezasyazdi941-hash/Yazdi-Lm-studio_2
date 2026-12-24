/* ماژول ۲: تجزیه نحوی پیشرفته فارسی (بند پیچیده، وابستگی دور، ابهام نحوی رتبه‌بندی‌شده، هم‌مرجعی و رفع ابهام معنایی) */
(function (root) {
  const L = root.FaLex || require('./fa-lex.js');
  const stem = w => w
    .replace(/گان$/, 'ه')
    .replace(/(.{2,}?)(ها|هایی|ان)$/, (m, a, s) => s === 'ان' && !/^(دانشجوی)/.test(a) ? m : a)
    .replace(/(ا|و)یی?$/, '$1')
    .replace(/ه ای$/, 'ه');
  const word = w => stem(w.replace(/^(دانشجو|اقا)ی$/, '$1'));

  // فعل انتهای بند (ساده، مرکب، استمراری، اسنادی، وجهی)
  function predicate(t) {
    const n = t.length; if (!n) return null;
    const last = t[n - 1];
    if (L.COPULA.has(last) || L.NCOPULA.has(last)) return { copula: true, neg: L.NCOPULA.has(last), used: 1, tense: /بود/.test(last) ? 'past' : 'present' };
    // فعل مرکب ۳ کلمه‌ای (مثل «موجب می شود»، «باعث می شود»، «ه ام / ه بوده است»)
    let v = n > 2 && L.VERBS.get(t[n - 3] + ' ' + t[n - 2] + ' ' + last), used = 3;
    if (!v) { v = n > 1 && L.VERBS.get(t[n - 2] + ' ' + last); used = 2; }
    if (!v) { v = L.VERBS.get(last); used = 1; }
    if (!v) return null;
    let lemma = v.lemma;
    if (L.LIGHT.has(lemma) && n - used - 1 >= 0 && L.NONVERBAL.has(t[n - used - 1])) {
      lemma = t[n - used - 1] + ' ' + lemma;
      used++;
    }
    return { lemma, neg: v.neg, person: v.person, tense: v.tense || 'unknown', used };
  }

  // رفع ابهام معنایی (WSD) با بافت اطراف
  function disambiguateSenses(tokens) {
    const normTokens = tokens.map(x => L.norm(x));
    const hits = [];
    for (let i = 0; i < normTokens.length; i++) {
      const w = normTokens[i], senses = L.POLYSEMY && L.POLYSEMY[w];
      if (!senses || !senses.length) continue;
      const win = new Set(normTokens.filter((_, j) => j !== i));
      const scored = senses.map(s => {
        const matched = s.cues.filter(c => win.has(L.norm(c)));
        return { sense: s.sense, label: s.label, score: matched.length, matched };
      }).sort((a, b) => b.score - a.score);
      const top = scored[0], second = scored[1] || { score: 0 };
      const ambig = top.score === 0 || top.score === second.score;
      hits.push({ word: w, index: i, chosen: top, alternatives: scored.slice(1), ambiguous: ambig, confidence: ambig ? 0.35 : Math.min(0.95, 0.55 + 0.15 * top.score) });
    }
    return hits;
  }

  // گروه اسمی: [سور] هسته (صفت/عدد)* (مضاف‌الیه یا نام) + بند موصولی «که ...»
  function nounPhrase(t, i, ctx = {}) {
    const start = i; let det = null;
    if (L.ALL.has(t[i])) det = 'all';
    else if (L.SOME.has(t[i])) det = 'some';
    else if (L.NO.has(t[i])) det = 'no';
    else if (L.MOST && L.MOST.has(t[i])) det = 'most';
    else if (L.ONLY && L.ONLY.has(t[i])) det = 'only';
    if (det || t[i] === 'یک' || t[i] === 'این' || t[i] === 'ان') i++;
    if (i >= t.length) return null;
    let head = word(t[i++]);
    const mods = [], name = [];
    if (L.PRONOUN.has(head)) {
      const ref = (ctx.entities && ctx.entities.length ? ctx.entities[ctx.entities.length - 1] : ctx.last);
      return ref ? { ref, facts: [], next: i, pronoun: head, coref: true } : null;
    }
    const clitic = /^(.+?)(?:اش|ش|شان|تان|مان)$/.exec(head);
    if (clitic && L.KIN.has(clitic[1])) {
      const owner = (ctx.entities && ctx.entities.length ? ctx.entities[ctx.entities.length - 1] : ctx.last);
      return owner ? { ref: clitic[1] + ' ' + owner, facts: [[clitic[1], owner]], next: i, coref: true } : null;
    }
    if (L.NAMES.has(head)) {
      while (i < t.length && L.NAMES.has(t[i])) head += ' ' + t[i++];
      return { ref: head, head, det, facts: [], next: i, start };
    }
    while (i < t.length) {
      if (L.ADJ.has(t[i])) mods.push(t[i++]);
      else if (t[i] === 'سال' && L.ADJ.has(t[i + 1])) { mods.push('سال ' + t[i + 1]); i += 2; }
      else if (t[i] === 'دانشگاه') mods.push(t.slice(i, i += L.ADJ.has(t[i + 1]) ? 2 : 1).join(' '));
      else break;
    }
    while (i < t.length && L.NAMES.has(t[i])) name.push(t[i++]);
    const phrase = [head, ...mods].join(' '), who = name.join(' ');
    if (who && L.KIN.has(head) && !L.TITLE.has(head)) {
      return { ref: phrase + ' ' + who, head, det, facts: [[phrase, who]], next: i, start };
    }
    if (who) {
      return {
        ref: who, head, det,
        facts: L.TITLE.has(head) || L.TITLE.has(head + 'ی') ? [[head, null], ...(mods.length ? [[phrase, null]] : [])] : [],
        next: i, start
      };
    }
    return { ref: phrase, head, phrase, det, facts: [], next: i, start };
  }

  // استخراج بند موصولی «... که ...» با حفظ وابستگی دور به نهاد
  function extractRelative(text) {
    const m = /^(.+?)\s+که\s+(.+?)\s*[،,]\s*(.+)$/.exec(text);
    if (!m) return null;
    return { headText: m[1].trim(), relText: m[2].trim(), tailText: m[3].trim() };
  }

  // بند ساده ← {subjects, object, comps, pred, neg, modality, senses, relative}
  function clause(text, ctx = {}) {
    const rawText = String(text || '').trim();
    if (!rawText) return null;
    const normObj = L.normColloq ? L.normColloq(rawText) : { text: L.norm(rawText), changed: false };
    const cleanText = L.norm(rawText);
    const modality = L.detectModality ? L.detectModality(cleanText) : { strength: 'factual', tags: [] };

    // بررسی مقایسه زمانی/ترتیبی و مقایسه‌های مرسوم
    const tmpCmp = /^(.+?)\s+(قبل|پیش|بعد|پس|همزمان)\s+(?:از|با)\s+(.+?)\s+([^\s]+)$/.exec(cleanText);
    if (tmpCmp) {
      const A = nounPhrase(tmpCmp[1].split(' '), 0, ctx);
      const B = nounPhrase(tmpCmp[3].split(' '), 0, ctx);
      if (A && B) {
        const dir = /^(قبل|پیش)$/.test(tmpCmp[2]) ? 'before' : tmpCmp[2] === 'همزمان' ? 'same_time' : 'after';
        const negVerb = /^(ن|نمی)/.test(tmpCmp[4]);
        return { temporal: dir, a: A.ref, b: B.ref, event: tmpCmp[4], subjects: [A], neg: negVerb, modality };
      }
    }

    const cmp = /^(.+?) از (.+?) (\S+تر)( \S+)?$/.exec(cleanText) || /^(.+?) (\S+تر) از (.+?)( \S+)?$/.exec(cleanText);
    if (cmp && (!cmp[4] || L.COPULA.has(cmp[4].trim()) || L.NCOPULA.has(cmp[4].trim()))) {
      let [, a, b, r, c] = cmp;
      if (b.endsWith('تر') && !r.endsWith('تر')) [b, r] = [r, b];
      const A = nounPhrase(a.split(' '), 0, ctx), B = nounPhrase(b.split(' '), 0, ctx);
      if (!A || !B) return null;
      const flip = L.COMPARE[r];
      return {
        compare: flip || r,
        a: flip ? B.ref : A.ref,
        b: flip ? A.ref : B.ref,
        subjects: [A],
        neg: !!c && L.NCOPULA.has(c.trim()),
        modality
      };
    }

    const rawTokens = cleanText.split(' ').filter(Boolean);
    const senses = disambiguateSenses(rawTokens);
    // حذف قیدهای زمانی و وجهی از لیست توکن‌ها تا ساختار نحوی خراب نشود
    let t = rawTokens.filter(w => !L.ADVERB.has(w) && !(L.MODAL && (L.MODAL.necessary.has(w) || L.MODAL.possible.has(w) || L.MODAL.default.has(w))));
    const p = predicate(t); if (!p) return null;
    t = t.slice(0, t.length - p.used);

    const nps = [], comps = [];
    let object = null, i = 0, objAt = t.indexOf('را');
    while (i < t.length) {
      if (t[i] === 'را') { object = nps.pop() || null; i++; continue; }
      if (t[i] === 'و' || t[i] === 'یا') { nps.join = t[i++]; continue; }
      const prep = L.PREP.has(t[i]) ? t[i++] : null;
      const subCtx = nps.length ? { ...ctx, last: nps[0].ref, entities: [...(ctx.entities || []), nps[0].ref] } : ctx;
      const np = nounPhrase(t, i, subCtx);
      if (!np) return null;
      i = np.next;
      if (prep) comps.push([prep, np]); else nps.push(np);
    }

    let subjects = nps, attr = null;
    const only = nps.length === 1 && !comps.length && p.copula && nps[0].phrase && nps[0].phrase.split(' ').length > 1 && L.ADJ.has(nps[0].phrase.split(' ').pop());
    if (only) {
      const w = nps[0].phrase.split(' '), adj = w.pop();
      nps[0] = { ...nps[0], ref: w.join(' '), phrase: w.join(' ') };
      nps.push({ ref: adj, facts: [], head: adj });
    }
    if (p.copula) {
      if (nps.length > 1) { attr = nps.slice(-1); subjects = nps.slice(0, -1); }
      else if (comps.length || nps.length === 1) { attr = nps.length && ctx.last ? [nps[0]] : null; subjects = attr ? [] : nps; }
    } else if (objAt < 0 && nps.length > 1 && !nps.join) {
      object = nps.pop();
    }

    if (!subjects.length) {
      const who = p.person === 0 ? 'من' : p.person === 1 ? 'تو' : (ctx.entities && ctx.entities.length ? ctx.entities[ctx.entities.length - 1] : ctx.last);
      if (!who) return null;
      subjects = [{ ref: who, facts: [], implied: true }];
    }
    if (p.copula && !attr && !comps.length) return null;

    // تشخیص ابهام وابستگی حرف اضافه (PP-attachment ambiguity)
    const ppAmbiguity = comps.length > 0 && (object || (subjects.length && !subjects[0].implied))
      ? comps.map(([prep, np]) => ({ prep, target: np.ref, attachments: ['verb', object ? 'object' : 'subject'] }))
      : [];

    const out = { subjects, join: nps.join, object, comps, attr: attr && attr[0], pred: p, neg: p.neg };
    if (modality.tags.length) out.modality = modality;
    if (senses.length) out.senses = senses;
    if (ppAmbiguity.length) out.ppAmbiguity = ppAmbiguity;
    if (normObj.changed) out.colloquialNormalized = normObj.text;
    return out;
  }

  // تجزیه بندهای پیچیده و وابسته (شرطی، علی، زمانی، تضادی، موصولی، متمم «که»)
  const LINKERS = [
    ['conditional', /^(?:اگر|چنانچه|در صورتی که|به شرط این ?که)\s+(.+?)(?:[،,]| انگاه | پس )\s*(.+)$/],
    ['exception', /^(.+?)\s+(?:مگر این ?که|جز این ?که|الا این ?که)\s+(.+)$/],
    ['causal', /^(.+?)\s+(?:چون|زیرا|چرا که|به دلیل این ?که)\s+(.+)$/],
    ['effect', /^(.+?)\s+(?:باعث می ?شود|موجب می ?شود|منجر به این می ?شود)\s+(?:که\s+)?(.+)$/],
    ['concessive', /^(?:با این ?که|اگرچه|هرچند)\s+(.+?)\s*[،,]\s*(.+)$/],
    ['contrast', /^(.+?)\s+(?:ولی|اما|با این حال)\s+(.+)$/],
    ['temporal_before', /^(?:قبل از این ?که|پیش از این ?که)\s+(.+?)\s*[،,]\s*(.+)$/],
    ['temporal_after', /^(?:بعد از این ?که|پس از این ?که|وقتی که)\s+(.+?)\s*[،,]\s*(.+)$/],
    ['complement', /^(.+?)\s+(?:گفت|می گوید|فهمید|فکر می کند|ادعا کرد|ثابت کرد|نشان داد)\s+(?:که\s+)?(.+)$/]
  ];

  function parseComplex(text, ctx = { last: null, entities: [] }) {
    const t = L.norm(text);
    const ent = [...(ctx.entities || (ctx.last ? [ctx.last] : []))];
    const localCtx = { ...ctx, entities: ent };

    // بند موصولی «... که ...، ...» (وابستگی دور فاعل → فعل اصلی)
    const rel = extractRelative(t);
    if (rel && !/^(اگر|چنانچه|با این|اگرچه|هرچند|قبل|بعد)/.test(t)) {
      const headNP = nounPhrase(rel.headText.split(' '), 0, localCtx);
      if (headNP) {
        localCtx.last = headNP.ref;
        localCtx.entities.push(headNP.ref);
        const relClause = clause(rel.relText, localCtx);
        const mainClause = clause(headNP.ref + ' ' + rel.tailText, localCtx);
        if (relClause && mainClause) {
          return {
            type: 'relative',
            antecedent: headNP.ref,
            relative: relClause,
            main: mainClause,
            longDistanceDep: { from: headNP.ref, toPredicate: mainClause.pred?.lemma || mainClause.compare || 'copula' },
            confidence: 0.86
          };
        }
      }
    }

    for (const [type, re] of LINKERS) {
      const m = re.exec(t);
      if (!m) continue;
      const left = parseComplex(m[1], localCtx);
      if (left && left.main && left.main.subjects?.[0]?.ref && !left.main.subjects[0].implied) {
        localCtx.last = left.main.subjects[0].ref;
        localCtx.entities.push(localCtx.last);
      }
      const right = parseComplex(m[2], localCtx);
      if (left && right) {
        return { type, left, right, confidence: Math.min(left.confidence || 0.9, right.confidence || 0.9) * 0.95 };
      }
    }

    const c = clause(t, localCtx);
    if (!c) return { type: 'unparsed', text: t, confidence: 0.1 };
    if (c.subjects?.[0]?.ref && !c.subjects[0].implied) {
      localCtx.last = c.subjects[0].ref;
      localCtx.entities.push(localCtx.last);
    }
    return { type: 'simple', main: c, confidence: c.ppAmbiguity?.length ? 0.78 : c.senses?.some(s => s.ambiguous) ? 0.72 : 0.92 };
  }

  // تولید فرضیه‌های رتبه‌بندی‌شده برای جملات مبهم (PP-attachment / WSD / coordination)
  function parseAmbiguous(text, ctx = {}) {
    const base = parseComplex(text, ctx);
    const hypotheses = [{ id: 1, parse: base, interpretation: 'وابستگی پیش‌فرض (فعل‌محور)', score: base.confidence || 0.8 }];
    const main = base.main;
    if (main?.ppAmbiguity?.length) {
      for (const amb of main.ppAmbiguity) {
        hypotheses.push({
          id: hypotheses.length + 1,
          parse: { ...base, attachmentOverride: { prep: amb.prep, target: amb.target, attachTo: amb.attachments[1] } },
          interpretation: `وابستگی «${amb.prep} ${amb.target}» به ${amb.attachments[1] === 'object' ? 'مفعول' : 'نهاد'}`,
          score: Math.max(0.25, (base.confidence || 0.75) - 0.16)
        });
      }
    }
    if (main?.senses?.length) {
      for (const s of main.senses) {
        if (s.ambiguous && s.alternatives?.length) {
          hypotheses.push({
            id: hypotheses.length + 1,
            parse: { ...base, senseOverride: { word: s.word, sense: s.alternatives[0].sense } },
            interpretation: `معنای جایگزین «${s.word}»: ${s.alternatives[0].label}`,
            score: Math.max(0.2, s.confidence - 0.08)
          });
        }
      }
    }
    const sum = hypotheses.reduce((a, h) => a + h.score, 0) || 1;
    hypotheses.forEach(h => h.prob = +(h.score / sum).toFixed(3));
    hypotheses.sort((a, b) => b.prob - a.prob);
    return { best: hypotheses[0], hypotheses, isAmbiguous: hypotheses.length > 1, senses: main?.senses || [] };
  }

  // حل هم‌مرجعی در دنباله‌ای از بندها/جملات
  function resolveCoref(sentences) {
    const ctx = { last: null, entities: [] };
    const out = [];
    for (const s of sentences) {
      const p = parseComplex(s, ctx);
      const links = [];
      const inspect = c => {
        if (!c) return;
        for (const sb of c.subjects || []) {
          if (sb.coref || sb.implied) links.push({ target: sb.ref, kind: sb.implied ? 'pro-drop' : 'pronoun' });
          else if (sb.ref && !sb.det) { ctx.last = sb.ref; ctx.entities.push(sb.ref); }
        }
        if (c.object?.coref) links.push({ target: c.object.ref, kind: 'object-coref' });
      };
      if (p.main) inspect(p.main);
      if (p.relative) inspect(p.relative);
      if (p.left?.main) inspect(p.left.main);
      if (p.right?.main) inspect(p.right.main);
      out.push({ text: s, parse: p, corefLinks: links });
    }
    return { items: out, entities: [...new Set(ctx.entities)] };
  }

  const api = { clause, predicate, nounPhrase, parseComplex, parseAmbiguous, resolveCoref, disambiguateSenses, extractRelative };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
