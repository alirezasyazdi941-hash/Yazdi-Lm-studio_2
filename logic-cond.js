/* استدلال گزاره‌ای «اگر … / آیا …» با بررسی همهٔ حالت‌ها */
(function (root) {
  const VERBS = { come: 'بیاید|آید|آمد|یاید|یامد', go: 'برود|رود|رفت', stay: 'بماند|ماند' };
  const ATOM = new RegExp(`([آ-ی]+) (نمی |می |ن)?(${Object.values(VERBS).join('|')})(?![آ-ی])`, 'g');
  const atoms = s => [...s.matchAll(ATOM)].map(m => ({
    key: m[1] + ':' + Object.keys(VERBS).find(k => VERBS[k].split('|').includes(m[3])),
    value: !(m[2] || '').startsWith('ن')
  }));
  function solve(q) {
    const t = String(q).replace(/\u200c/g, ' ').replace(/ي/g, 'ی');
    if (!/اگر/.test(t) || !/آیا/.test(t) || /(^| )(یا|و|مگر|فقط|هر)( |$)/.test(t)) return null;
    const rules = [], facts = []; let goal = null;
    for (const s of t.split(/[.!؟?؛]+/).map(x => x.trim()).filter(Boolean)) {
      const a = atoms(s);
      if (s.startsWith('اگر') && a.length === 2) rules.push(a);
      else if (s.startsWith('آیا') && a.length === 1) goal = a[0];
      else if (a.length === 1) facts.push(a[0]);
      else return null;   // جمله‌ای که نفهمیدیم: حدس نمی‌زنیم
    }
    const keys = [...new Set([...rules.flat(), ...facts, goal || {}].map(a => a.key).filter(Boolean))];
    if (!goal || !rules.length || keys.length > 12) return null;
    const seen = new Set(); let models = 0;
    for (let n = 0; n < 2 ** keys.length; n++) {
      const is = a => !!(n & (1 << keys.indexOf(a.key))) === a.value;
      if (facts.every(is) && rules.every(([p, c]) => !is(p) || is(c))) { models++; seen.add(is(goal)); }
    }
    const text = !models ? 'مقدمه‌ها تناقض دارند.' : seen.size > 1 ? 'از مقدمه‌ها نمی‌شود نتیجه گرفت.' : seen.has(true) ? 'بله.' : 'نه.';
    return { text, src: 'منطق', steps: [`${rules.length} شرط و ${facts.length} واقعیت`, `${2 ** keys.length} حالت بررسی شد؛ ${models} حالت سازگار`] };
  }
  if (typeof module !== 'undefined') module.exports = { solve }; else root.COND = { solve };
})(this);
