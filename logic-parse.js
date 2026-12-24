/* ماژول ۳ — تجزیه‌گر: جملهٔ فارسی ← فرمول منطقی
   اگر جمله‌ای را کامل نفهمد null برمی‌گرداند (حدس نمی‌زند). */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const L = node ? require('./logic-lex.js') : root.LogicLex;
  const F = node ? require('./logic-form.js') : root.LogicForm;

  const DUMMY = /^(کس|کسی|فرد|فردی|ادم|ادمی|شخص|شخصی|چیز|چیزی)$/;
  const OPPOSITE = { 'کوچکتر': 'بزرگتر', 'کوتاهتر': 'بلندتر', 'کندتر': 'سریعتر', 'سردتر': 'گرمتر', 'سبکتر': 'سنگینتر', 'جوانتر': 'پیرتر', 'ارزانتر': 'گرانتر', 'ضعیفتر': 'قویتر' };
  const QUANT = /^(هر|همه|تمام|هیچ|بعضی|برخی)(?: از)? (.+)$/;

  function create(known) {   // known: واژه‌های دیده‌شده در کل متن
    // «مهندسی» ← «مهندس» فقط وقتی «مهندس» جای دیگری هم آمده باشد
    const noun = w => { w = L.singular(w); const one = w.replace(/(ی)?ان$/, ''); if (one.length > 2 && one !== w && known.words.has(one)) return one; return w.length > 3 && w.endsWith('ی') && known.words.has(w.slice(0, -1)) ? w.slice(0, -1) : w; };
    const phrase = ws => ws.map(noun).join(' ');

    /* محمول از روی واژه‌های بعد از فاعل */
    function predicate(words, term) {
      if (!words.length) return null;
      const ws = words.slice(), last = ws[ws.length - 1];
      let neg = false;
      if (L.NOT_COPULA.test(last)) { neg = true; ws.pop(); }
      else if (L.COPULA.test(last)) ws.pop();
      else if (L.isVerb(last)) { const v = L.verb(last); neg = v.neg; ws[ws.length - 1] = v.stem; }
      else return null;
      if (!ws.length || ws.length > 4) return null;
      const atom = F.p(phrase(ws), term);
      return neg ? F.not(atom) : atom;
    }

    /* مقایسه: «الف از ب بزرگتر است» یا «الف بزرگتر از ب است» */
    function comparison(s) {
      const tail = '( نیست| نیستند| نباشد| است| هست| باشد)?$';
      let m = new RegExp('^(.+?) از (.+?) (\\S+تر)' + tail).exec(s), a, b, r, t;
      if (m) [, a, b, r, t] = m;
      else if ((m = new RegExp('^(.+?) (\\S+تر) از (.+?)' + tail).exec(s))) [, a, r, b, t] = m;
      else return null;
      if (a.includes(' ') || !/^\S+( (و|یا) (از )?\S+)*$/.test(b)) return null;
      const flip = !!OPPOSITE[r]; if (flip) r = OPPOSITE[r];
      const many = (/ یا /.test(b) ? F.or : F.and);
      const atom = many(b.split(/ (?:و|یا) (?:از )?/).map(y => F.p('>' + r, flip ? y : a, flip ? a : y)));
      return /^ ?ن/.test(t || '') ? F.not(atom) : atom;
    }

    /* جملهٔ سادهٔ یک‌فاعلی */
    function simple(s, subject) {
      const c = comparison(s); if (c) return c;
      let w = s.split(' ');
      if (subject) return predicate(w, subject);
      if (w.length < 2) {   // گزارهٔ بی‌فاعل: «میبارد»
        return L.isVerb(w[0]) ? predicate(w, '') : null;
      }
      const two = w.slice(0, 2).join(' '), size = known.names.has(two) && w.length > 2 ? 2 : 1;
      return predicate(w.slice(size), phrase(w.slice(0, size)));
    }

    /* «و» / «یا»: جملهٔ جدا، فاعل مشترک یا خبر مشترک */
    function joined(s, sep, join, subject) {
      const parts = s.split(sep);
      const last = parts[parts.length - 1], head = parts.slice(0, -1);
      let out;
      if (head.every(p => !p.includes(' ')) && !subject && last.split(' ').length > 2 && !L.isVerb(parts[0])) {
        // «علی و رضا دانشجو هستند»
        const rest = last.split(' ').slice(1).join(' ');
        out = [...head, last.split(' ')[0]].map(n => compound(n + ' ' + rest));
      } else {
        const first = subject || parts[0].split(' ')[0];
        const tail = last.split(' ').pop();
        out = parts.map((p, i) => {
          if (!L.ends(p)) p += ' ' + tail;                       // «دانشجو و شاغل است»
          if (i === 0) return compound(p, subject);
          const w = p.split(' ');
          const light = /(کن|شو|دار|ده|خور|زن|گیر|خوان)(د|ند)$/.test(w[w.length - 1]);
          const own = w.length > 1 && (known.subjects.has(w[0]) || (w.length === 2 && !light && L.isVerb(w[1])));
          return compound(p, own ? null : first);
        });
      }
      return out.includes(null) ? null : join(out);
    }

    function compound(s, subject) {
      s = s.trim().replace(/^(پس|و|همچنین|نیز) /, '');
      let m;
      const whole = comparison(s); if (whole) return whole;
      if ((m = /^یا (.+?) یا (.+)$/.exec(s))) { const a = compound(m[1] + (L.ends(m[1]) ? '' : ' ' + m[2].split(' ').pop()), subject), b = compound(m[2], subject); return a && b && F.xor(a, b); }
      if ((m = /^نه (.+?) (?:و )?نه (.+)$/.exec(s))) { const tail = m[2].split(' ').pop(); const a = compound(m[1] + (L.ends(m[1]) ? '' : ' ' + tail), subject), b = compound(m[2], subject || (m[2].split(' ').length < 3 ? m[1].split(' ')[0] : null)); return a && b && F.and([F.not(a), F.not(b)]); }
      if (s.includes(' یا ')) return joined(s, ' یا ', F.or, subject);
      if (s.includes(' و ')) return joined(s, ' و ', F.and, subject);
      return simple(s, subject);
    }

    /* شرط‌ها */
    function conditional(s) {
      let m;
      if ((m = /^(.+?) اگر و (?:تنها|فقط) اگر (.+)$/.exec(s))) return two(m[1], m[2], F.iff);
      if ((m = /^(.+?) (?:فقط|تنها) (?:اگر|وقتی که|وقتی) (.+)$/.exec(s))) return two(m[1], m[2], F.imp);
      if ((m = /^(.+?) مگر (?:اینکه |انکه )?(.+)$/.exec(s))) return two(m[2], m[1], (a, b) => F.imp(F.not(a), b));
      if (/^(اگر|هرگاه|وقتی) /.test(s)) {
        const body = s.replace(/^(اگر|هرگاه|وقتی)( که)? /, '');
        m = /^(.+?) ?(?:،|,| انگاه | ان گاه ) ?(?:انگاه |پس )?(.+)$/.exec(body) || /^(.+? (?:باشد|باشند|نباشد|نباشند|شود|نشود)) (.+)$/.exec(body);
        return m && two(m[1], m[2], F.imp);
      }
      return undefined;   // شرطی نیست
    }
    function two(a, b, make) {
      const w = b.split(' ');   // «… اگر درس بخواند»: فاعل از بند اول
      if (w.length > 1 && w.length <= 3 && /^(درس|امتحان|کار|ورزش|تمرین|تلاش|مطالعه|شرکت)$/.test(w[0]) && L.isVerb(w[w.length - 1])) b = a.split(' ')[0] + ' ' + b;
      const x = compound(a.replace(/[،,]\s*$/, '')), y = compound(b.replace(/^(او|ان|وی) /, a.split(' ')[0] + ' ')); return x && y && make(x, y); }

    /* سورها */
    function quantified(q, rest) {
      let w = rest.split(' ');
      if (DUMMY.test(w[0]) && w.length > 2) w = w.slice(1);
      if (w[0] === 'که') w = w.slice(1);
      let cls = [noun(w[0])], tail = w.slice(1);
      if (tail[0] === 'که') {                       // «هر گربه‌ای که سیاه است شیطان است»
        const cut = tail.findIndex((x, i) => i > 1 && (L.COPULA.test(x) || L.NOT_COPULA.test(x) || L.isVerb(x.replace(/[،,]$/, ''))));
        if (cut < 0) return null;
        const extra = predicate(tail.slice(1, cut + 1).map(x => x.replace(/[،,]$/, '')), '$x');
        if (!extra) return null;
        cls.push(extra); tail = tail.slice(cut + 1);
      }
      if (tail[0] === '،') tail = tail.slice(1);
      if (tail[0] === 'ی') tail = tail.slice(1);
      const body = tail.length ? compound(tail.join(' '), '$x') : null;
      if (!body) return null;
      const guard = F.and([F.p(cls[0], '$x'), ...cls.slice(1)]);
      if (q === 'هیچ') return F.all(F.imp(guard, F.not(body[0] === '!' ? body[1] : body)));   // نفی دوگانهٔ فارسی
      if (q === 'بعضی' || q === 'برخی') return F.some(F.and([guard, body]));
      return F.all(F.imp(guard, body));
    }

    /* ترفند: «انسان فانی است» وقتی «انسان» جای دیگری خبر است، یعنی «هر انسان» */
    function generic(s) {
      const w = s.split(' '), k = noun(w[0]);
      if (w.length < 3 || !known.classes.has(k) || / (و|یا|از) /.test(s)) return null;
      const body = predicate(w.slice(1), '$x');
      return body && F.all(F.imp(F.p(k, '$x'), body));
    }

    function sentence(s) {
      s = s.trim().replace(/^(پس|اما|ولی|و|همچنین|می ?دانیم که|میدانیم که) /, '').replace(/^همه ی /, 'همه ');
      if (L.UNSUPPORTED.test(s)) return null;
      let m;
      if ((m = /^(?:اگر|هرگاه) (?:کسی|چیزی|شخصی|فردی) (.+?) ?(?:،|,| انگاه ) ?(?:(?:او|ان|وی) )?(.+)$/.exec(s))) {
        const a = compound(m[1], '$x'), b = compound(m[2].replace(/^(انگاه|پس) /, ''), '$x'); return a && b && F.all(F.imp(a, b));
      }
      if ((m = QUANT.exec(s))) return quantified(m[1] === 'همه' || m[1] === 'تمام' ? 'هر' : m[1], m[2]);
      const c = conditional(s); if (c !== undefined) return c;
      const g = generic(s); if (g) return g;
      return compound(s.replace(/[،,]/g, ' و '));
    }
    return { sentence, compound, noun };
  }

  /* پیش‌خوانی متن: چه واژه‌هایی فاعل‌اند؟ کدام نام‌ها دوکلمه‌ای‌اند؟ */
  function survey(sentences) {
    const words = new Set(), subjects = new Set(), classes = new Set(), heads = {}, names = new Set();
    for (const s of sentences) {
      const w = s.replace(/[،,؟?]/g, ' ').split(' ').filter(Boolean).map(L.singular);
      w.forEach(x => words.add(x));
      if (w.length > 2 && L.COPULA.test(w[w.length - 1])) classes.add(w[w.length - 2]);
      for (const [i, c] of s.replace(/^(اگر|ایا|هرگاه) /, '').split(/[،,]| و | یا /).entries()) {
        const p = c.trim().split(' ');
        if (p.length > 2 || (p.length === 2 && i === 0)) subjects.add(p[0]);
        if (p.length > 3 && L.COPULA.test(p[p.length - 1]) && !QUANT.test(c)) { const k = p[0] + ' ' + p[1]; heads[k] = (heads[k] || 0) + 1; }
      }
    }
    for (const [k, n] of Object.entries(heads)) if (n > 1) names.add(k);
    return { words, subjects, classes, names };
  }

  const api = { create, survey };
  if (node) module.exports = api; else root.LogicParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
