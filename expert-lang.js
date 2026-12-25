/* دستیار زبان فارسی و انگلیسی. زیردستیارها: واژه‌نامه، املا، قواعد، غلط‌گیر انگلیسی.
   منابع: lex-fa-syn.json ، lex-fa-ant.json ، lex-fa-en.json ، lang-fa.json ، lang-en.json (فقط هنگام نیاز بارگذاری می‌شوند). */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const Brain = node ? require('./brain.js') : root.Brain;
  const Translator = node ? require('./translator.js') : root.Translator;
  const norm = (node ? require('./brain-intent.js') : root.BrainIntent).normalize;
  const clean = s => norm(s).replace(/[؟?!.«»"'():]/g, ' ').replace(/\s+/g, ' ').trim();

  /* ---- مترادف، متضاد و معنی فارسی ---- */
  const ASK = '(?: (?:چیست|چیه|چی هست|چی می ?شود|چی میشه|را بگو|رو بگو|بگو|بده))?$';
  const FILL = '(?:(?:برای|کلمه|واژه|لغت)(?: ی|ی)? )*';
  const SYN = '(?:مترادف|هم ?معنی|هم ?معنای)', ANT = '(?:متضاد|مخالف|ضد)';
  const before = w => new RegExp(`^(?:(?:یک|یه|چند) )?${w}(?: ?های?)? ${FILL}(.+?)${ASK}`); // «مترادف برای شادی»
  const after = w => new RegExp(`^${FILL}(.+?) (?:(?:یک|یه) )?${w}(?: ?(?:ش|اش|آن))?${ASK}`); // «شادی مترادفش چیه»
  const LEX = [
    ['ant', before(ANT)],
    ['syn', before(SYN)],
    ['mean', new RegExp(`^(?:معنی|معنای) ${FILL}(.+?)${ASK}`)],
    ['mean', /^(.+?) یعنی (?:چه|چی)$/],
    ['ant', after(ANT)],
    ['syn', after(SYN)]
  ];
  // پرسش‌های «به انگلیسی» کار واژه‌نامه است
  const lexAsk = a => {
    const t = clean(a.raw.replace(/:/g, ' '));
    if (/انگلیسی|english/.test(t)) return null;
    for (const [kind, re] of LEX) { const m = re.exec(t); if (m) return { kind, word: m[1].trim() }; }
    return null;
  };
  // یکسان‌سازی برای جستجو: آ/ا، همزه، نیم‌فاصله و اعراب
  const key = s => clean(s).replace(/[ً-ْٔ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ /g, '');

  /** از متن معنی، مترادف‌های کوتاه و متضادهای صریح را جدا می‌کند */
  function parseSense(def) {
    const syn = [], ant = [];
    for (let part of def.replace(/\([^)]*\)/g, '').split(/[،,؛]/)) {
      part = part.trim();
      const opp = /^(?:متضاد|مقابل) (.+)$/.exec(part);
      if (opp) ant.push(opp[1]);
      else if (part && !/^(ج|جمع|مخفف|ممال|کنایه|مجاز|در ) /.test(part + ' ') && part.split(' ').length <= 3) syn.push(part);
    }
    return { syn, ant };
  }

  let cache = null;
  function index(main, opposite) {
    if (cache?.main === main) return cache;
    const heads = new Map(), reverse = new Map(), ants = new Map();
    const add = (map, k, v) => { if (!map.has(k)) map.set(k, new Set()); map.get(k).add(v); };
    const pair = (x, y) => { add(ants, key(x), y); add(ants, key(y), x); };
    for (const [head, senses] of main.entries) {
      heads.set(key(head), { head, senses });
      for (const d of senses) {
        const p = parseSense(d);
        p.syn.forEach(w => add(reverse, key(w), head));
        p.ant.forEach(w => pair(head, w));
      }
    }
    opposite.pairs.forEach(([x, y]) => pair(x, y));
    return (cache = { main, heads, reverse, ants });
  }

  const thesaurus = load => ({
    id: 'thesaurus', title: 'مترادف و متضاد',
    bid: a => lexAsk(a) ? 0.9 : 0,
    async run(a) {
      const { kind, word } = lexAsk(a), k = key(word);
      const ix = index(await load('lex-fa-syn.json'), await load('lex-fa-ant.json'));
      const entry = ix.heads.get(k), back = [...(ix.reverse.get(k) || [])].filter(h => key(h) !== k);
      const opp = [...(ix.ants.get(k) || [])];
      const list = x => x.slice(0, 15).join('، ');
      let lines = [];
      if (kind === 'ant') {
        if (opp.length) lines = [`متضاد «${word}»: **${list(opp)}**`];
      } else {
        const own = entry ? entry.senses.flatMap(d => parseSense(d).syn) : [];
        const syn = [...new Set([...own, ...back])].filter(w => key(w) !== k);
        if (kind === 'syn' && syn.length) lines = [`مترادف «${word}»: **${list(syn)}**`];
        if (kind === 'mean' && entry) lines = [`**${entry.head}**`, ...[...new Set(entry.senses)].map(d => '• ' + d)];
        else if (kind === 'mean' && back.length) lines = [`«${word}» در معنی این واژه‌ها آمده است: **${list(back)}**`];
        if (lines.length && opp.length) lines.push(`متضاد: ${list(opp)}`);
      }
      // پیدا نشد: مسیرهای بعدی (آموخته‌های خود کاربر، دانش) امتحان می‌شوند
      return lines.length ? { text: lines.join('\n'), confidence: 0.92, src: 'مترادف و متضاد', steps: [`جستجو در ${ix.heads.size} مدخل`] } : null;
    }
  });

  /* ---- املا ---- */
  const spelling = load => ({
    id: 'spelling', title: 'درست‌نویسی',
    bid: a => a.flags.has('spelling') ? 0.85 : 0,
    async run(a) {
      const t = ' ' + clean(a.raw) + ' ';
      const { spelling: list } = await load('lang-fa.json');
      const hits = list.filter(x => [x.right, ...x.wrong].some(w => t.includes(' ' + norm(w) + ' ')));
      if (!hits.length) return null;
      return { text: hits.map(x => `✅ **${x.right}**\n❌ ${x.wrong.join('، ')}${x.note ? '\n' + x.note : ''}`).join('\n\n'), confidence: 0.95, src: 'درست‌نویسی' };
    }
  });

  /* ---- قواعد دو زبان ---- */
  const RULE_CUE = /گرامر|قاعده|فرق|تفاوت|کی |چه وقت|کاربرد|grammar|difference|when|how to use|rule|tense|کدام|کدوم/;
  const rules = load => ({
    id: 'rules', title: 'قواعد زبان',
    bid: a => RULE_CUE.test(a.text) && (a.flags.has('grammar') || /گذشته|حال|آینده|می ?شه|«را»| را |a و an|in on at|much|many/.test(a.text)) ? 0.75 : 0,
    async run(a) {
      const packs = await Promise.all([load('lang-fa.json'), load('lang-en.json')]);
      const words = ' ' + clean(a.raw) + ' ';
      // امتیاز هر قاعده: تعداد کلیدواژه‌های حاضر در پرسش؛ کلیدِ «الف+ب» یعنی هر دو لازم‌اند
      const ranked = packs.flatMap(p => p.rules)
        .map(r => ({ r, n: r.keys.filter(k => k.split('+').every(w => words.includes(' ' + norm(w) + ' '))).length }))
        .filter(x => x.n).sort((x, y) => y.n - x.n);
      if (!ranked.length) return null;
      const r = ranked[0].r;
      return { text: `**${r.title}**\n${r.body}\n\nمثال:\n${r.examples.map(e => '• ' + e).join('\n')}`, confidence: 0.9, src: 'قواعد زبان' };
    }
  });

  /* ---- غلط‌گیر انگلیسی (قاعده‌ای) ---- */
  async function checkEnglish(load, sentence) {
    const { fixes } = await load('lang-en.json');
    let text = sentence.trim();
    const notes = [];
    for (const f of fixes) {
      const re = new RegExp(f.find, f.flags ?? 'gi');
      const next = text.replace(re, f.replace);
      if (next !== text) { text = next; notes.push(f.why); }
    }
    return { text, notes };
  }
  const checker = load => ({
    id: 'en-check', title: 'غلط‌گیر انگلیسی',
    bid: a => a.flags.has('check') && a.lang === 'en' ? 0.95 : 0,
    async run(a) {
      const sentence = a.raw.slice(a.raw.indexOf(':') + 1).trim();
      if (!sentence) return null;
      const r = await checkEnglish(load, sentence);
      return {
        text: r.notes.length ? `**${r.text}**\n\n${r.notes.map(n => '• ' + n).join('\n')}` : 'با قاعده‌های فعلی خطایی پیدا نکردم. این به معنی بی‌غلط بودن جمله نیست.',
        confidence: r.notes.length ? 0.85 : 0.55, src: 'غلط‌گیر انگلیسی'
      };
    }
  });

  function create(load) {
    return Brain.group({
      id: 'language', title: 'زبان',
      can: ['مترادف، متضاد و معنی: `مترادف شادی` ، `متضاد دانا` ، `معنی رخسار`', 'ترجمهٔ واژه و متن کامل: `سلام به انگلیسی` ، `ترجمه به انگلیسی: متن تو` (متن بلند آنلاین)', 'درست‌نویسی: `املای سپاسگزار`', 'قواعد: `فرق a و an` ، `قاعده نیم‌فاصله`', 'غلط‌گیری انگلیسی: `check: he go to school`'],
      children: [thesaurus(load), Translator.expert(load), spelling(load), rules(load), checker(load)]
    });
  }

  const api = { create };
  if (node) module.exports = api; else root.ExpertLang = api;
})(typeof window !== 'undefined' ? window : globalThis);
