/* ماژول ۲ — فرمول‌ها: ساخت درخت منطقی و نمایش نمادین آن
   گره‌ها:  ['p', محمول, ترم...]  ['!',a]  ['&',..]  ['|',..]  ['>',a,b]  ['=',a,b]  ['^',a,b]
            ['A', f]  (برای هر x)   ['E', f]  (وجود دارد x)    ترم متغیر = '$x' */
(function (root) {
  const F = {
    p: (name, ...args) => ['p', name, ...args],
    not: a => a[0] === '!' ? a[1] : ['!', a],
    and: xs => xs.length > 1 ? ['&', ...xs] : xs[0],
    or: xs => xs.length > 1 ? ['|', ...xs] : xs[0],
    imp: (a, b) => ['>', a, b], iff: (a, b) => ['=', a, b], xor: (a, b) => ['^', a, b],
    all: f => ['A', f], some: f => ['E', f],
  };
  const SIGN = { '&': ' ∧ ', '|': ' ∨ ', '>': ' → ', '=': ' ↔ ', '^': ' ⊕ ' };
  function show(f, top = true) {
    if (f[0] === 'p') {
      const [, name, ...a] = f;
      if (name[0] === '>') return `${name.slice(1)}(${a.join(', ')})`;
      return a[0] === '' ? name : `${name}(${a.join(', ').replace(/\$x/g, 'x')})`;
    }
    if (f[0] === '!') return '¬' + show(f[1], false);
    if (f[0] === 'A') return '∀x ' + show(f[1], false);
    if (f[0] === 'E') return '∃x ' + show(f[1], false);
    const s = f.slice(1).map(x => show(x, false)).join(SIGN[f[0]]);
    return top ? s : '(' + s + ')';
  }
  /* جای‌گذاری متغیر */
  const bind = (f, c) => f[0] === 'p' ? ['p', f[1], ...f.slice(2).map(t => t === '$x' ? c : t)] : [f[0], ...f.slice(1).map(x => bind(x, c))];
  const atoms = (f, out = []) => { if (f[0] === 'p') out.push(f); else f.slice(1).forEach(x => atoms(x, out)); return out; };
  const api = { ...F, show, bind, atoms };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LogicForm = api;
})(typeof window !== 'undefined' ? window : globalThis);
