/* ماژول ۵ — موتور: متن ← تجزیه ← اثبات ← پاسخ توضیح‌دار
   دستورها:  «به منطق: ...» فقط تبدیل  ،  «منطق: ...» تبدیل و اثبات */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const need = (name, file) => node ? require(file) : root[name];
  const L = need('LogicLex', './logic-lex.js'), F = need('LogicForm', './logic-form.js');
  const P = need('LogicParse', './logic-parse.js'), S = need('LogicSolve', './logic-solve.js');
  const SRC = 'منطق';
  const isQuestion = s => /[؟?]$/.test(s) || /^ایا /.test(s);
  const WHO = /^(?:پس )?(?:چه کسی|چه کسانی|چه کس|کی|کدام(?: یک)?) (.+)$/;
  const WHAT = /(چه نتیجه|نتیجه چیست|چه می ?توان گفت|چه چیزی نتیجه)/;

  const split = t => t.split(/(?<=[؟?])|[.!؛\n]+/).map(x => x.trim()).filter(Boolean);

  function solve(input) {
    let text = L.normalize(input), mode = 'auto', m;
    if ((m = /^(به منطق|تبدیل به منطق|منطق) ?: ?([\s\S]+)$/.exec(text))) mode = m[1] === 'منطق' ? 'prove' : 'convert', text = m[2];
    const sentences = split(text);
    if (mode === 'auto' && (sentences.length < 2 || !isQuestion(sentences[sentences.length - 1]))) return null;
    if (/(راستگو|دروغگو)/.test(text) || sentences.length > 24) return null;

    let goalText = null;
    if (mode !== 'convert' && isQuestion(sentences[sentences.length - 1])) goalText = sentences.pop();
    const bare = s => s.replace(/[؟?]/g, '').replace(/^(پس )?(ایا )?(حتما )?/, '').trim();
    const parser = P.create(P.survey([...sentences, goalText ? bare(goalText) : '']));

    const premises = [], failed = [];
    for (const s of sentences) { const f = parser.sentence(s.replace(/[؟?]/g, '')); f ? premises.push({ s, f }) : failed.push(s); }
    const listing = () => premises.map((p, i) => `${i + 1}) ${F.show(p.f)}`).join('\n');
    const reply = (t, steps) => ({ text: t, steps, src: SRC });
    const stuck = list => mode === 'auto' ? null : reply('این جمله‌ها را کامل نفهمیدم و حدس نمی‌زنم:\n' + list.map(x => '• ' + x).join('\n') + '\n\nساده‌تر بنویس، مثل: «هر انسان فانی است» یا «اگر باران ببارد، زمین خیس است».', ['تجزیه ناقص ماند']);
    if (failed.length) return stuck(failed);
    if (!premises.length) return null;
    if (mode === 'convert') return reply('**ترجمه به منطق:**\n' + listing(), premises.map(p => `«${p.s}» ← ${F.show(p.f)}`));

    try {
      const facts = premises.map(p => p.f);
      if (!S.check(facts)) return reply('مقدمه‌ها با هم **تناقض** دارند؛ از تناقض هر نتیجه‌ای درمی‌آید.', premises.map((p, i) => `${i + 1}) ${F.show(p.f)}`));
      if (!goalText) return reply('مقدمه‌ها **سازگارند**.\n' + listing(), ['همهٔ مقدمه‌ها هم‌زمان می‌توانند درست باشند']);
      const g = bare(goalText);
      const entails = goal => !S.check([...facts, F.not(goal)]);
      const names = [...new Set(facts.flatMap(f => F.atoms(f).flatMap(a => a.slice(2))).filter(t => t && t !== '$x'))];
      const preds = [...new Set(facts.flatMap(f => F.atoms(f).map(a => a[1])).filter(x => x[0] !== '>'))];

      if (WHAT.test(g)) {      // ترفند: همهٔ نتیجه‌های تازه
        const found = [];
        for (const n of names) for (const p of preds) for (const goal of [F.p(p, n), F.not(F.p(p, n))])
          if (!facts.some(f => JSON.stringify(f) === JSON.stringify(goal)) && entails(goal)) found.push(F.show(goal));
        return reply(found.length ? '**نتیجه‌های قطعی:**\n' + found.map(x => '• ' + x).join('\n') : 'نتیجهٔ تازه‌ای قطعی نیست.', premises.map(p => F.show(p.f)));
      }
      if ((m = WHO.exec(g))) {
        const probe = parser.compound(m[1], '$x'); if (!probe) return stuck([goalText]);
        const yes = names.filter(n => entails(F.bind(probe, n)));
        return reply(yes.length ? `**${yes.join('، ')}**` : 'از این مقدمه‌ها دربارهٔ هیچ‌کس قطعی نیست.', [...premises.map(p => F.show(p.f)), 'پرسش: ' + F.show(probe)]);
      }
      const goal = parser.sentence(g); if (!goal) return stuck([goalText]);
      const proof = (neg, verdict) => {
        const used = S.core(facts, neg);
        return reply(verdict, [...premises.map((p, i) => `مقدمه ${i + 1}: ${F.show(p.f)}`), 'حکم: ' + F.show(goal), 'برهان خلف: نقیض به مقدمه‌ها اضافه شد و تناقض داد', 'مقدمه‌های لازم: ' + (used.map(i => i + 1).join('، ') || 'هیچ (همان‌گو)')]);
      };
      if (entails(goal)) return proof(F.not(goal), '**بله.** از مقدمه‌ها به‌طور قطعی نتیجه می‌شود.');
      if (entails(F.not(goal))) return proof(goal, '**نه.** نقیض آن از مقدمه‌ها نتیجه می‌شود.');
      // ترفند: مثال نقض
      const world = S.check([...facts, F.not(goal)]);
      const example = Object.entries(world).slice(0, 12).map(([k, v]) => F.show(F[v ? 'p' : 'not'](...(v ? JSON.parse(k).slice(1) : [JSON.parse(k)])))).join(' ، ');
      return reply('**نمی‌شود نتیجه گرفت.**\nحالتی هست که همهٔ مقدمه‌ها درست‌اند ولی حکم نه:\n' + example, [...premises.map(p => 'مقدمه: ' + F.show(p.f)), 'حکم: ' + F.show(goal), 'مثال نقض پیدا شد']);
    } catch (e) {
      if (e.message === 'limit') return reply('این مسئله برای موتور روی گوشی بزرگ است؛ مقدمه‌ها را کمتر کن.', ['توقف جستجو']);
      throw e;
    }
  }
  const safe = q => { try { return solve(q); } catch { return null; } };
  const api = { solve: safe };
  if (node) module.exports = api; else root.LOGIC = api;
})(typeof window !== 'undefined' ? window : globalThis);
