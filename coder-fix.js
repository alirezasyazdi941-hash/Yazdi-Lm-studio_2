/* دیباگ و رفع خطا — فقط اصلاح‌های کم‌خطر خودکار است؛ بقیه هشدار داده می‌شود. کد اجرا نمی‌شود. */
(function (root) {
  const detect = c => /<\/?[a-z][^>]*>/i.test(c) && /<\/[a-z]+>|<!doctype/i.test(c) ? 'html'
    : /^\s*(def |elif |from \w+ import|import \w+\s*$)|^\s*(if|for|while|class)\b[^({\n]*:\s*$|^\s*print\b/m.test(c) ? 'py'
      : /^\s*[.#@]?[\w-]+[^=(){}\n]*\{[^{}]*[\w-]+\s*:/m.test(c) && !/\b(const|let|var|function)\b|=>/.test(c) ? 'css' : 'js';
  const TYPOS = {
    js: { funtion: 'function', fucntion: 'function', functoin: 'function', retrun: 'return', reutrn: 'return', consle: 'console', cosnole: 'console', docuemnt: 'document', documnet: 'document', lenght: 'length', getElementByID: 'getElementById', getElementsById: 'getElementById', innerHtml: 'innerHTML', addEventlistener: 'addEventListener', quertSelector: 'querySelector', cosnt: 'const', flase: 'false', ture: 'true' },
    py: { pritn: 'print', pirnt: 'print', retrun: 'return', improt: 'import', true: 'True', false: 'False', null: 'None', ture: 'True', flase: 'False', lenght: 'length', esle: 'else' },
  };
  /* متن را به تکه‌های «کد» و «رشته/توضیح» می‌شکند تا داخل رشته‌ها دست نخورد */
  const parts = (code, lang) => code.split(lang === 'py' ? /("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#.*)/ : /(\/\/.*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)/);
  const bare = (code, lang) => parts(code, lang).map((p, i) => i % 2 ? p.replace(/[^\n]/g, ' ') : p).join('');
  const OPEN = { '(': ')', '[': ']', '{': '}' };

  function typos(code, lang, notes) {
    return parts(code, lang).map((p, i) => i % 2 ? p : p.replace(/[A-Za-z_]\w*/g, w => {
      if (!Object.hasOwn(TYPOS[lang], w)) return w;
      notes.push(`غلط تایپی: ${w} ← ${TYPOS[lang][w]}`); return TYPOS[lang][w];
    })).join('');
  }
  /* پرانتز و آکولاد: زیادی حذف، کم‌مانده در جای درست (پیش از بستنِ بعدی یا آخر) اضافه */
  function brackets(code, lang, notes) {
    const mask = bare(code, lang), stack = [], edits = [];
    for (let i = 0; i < mask.length; i++) {
      const c = mask[i];
      if (OPEN[c]) stack.push({ c, i });
      else if (c === ')' || c === ']' || c === '}') {
        if (!stack.some(x => OPEN[x.c] === c)) { edits.push({ i, del: 1, ins: '' }); notes.push(`«${c}» اضافه حذف شد (خط ${line(code, i)})`); continue; }
        while (OPEN[stack[stack.length - 1].c] !== c) { const o = stack.pop(); edits.push({ i, del: 0, ins: OPEN[o.c] }); notes.push(`«${OPEN[o.c]}» جاافتاده اضافه شد (خط ${line(code, i)})`); }
        stack.pop();
      }
    }
    let out = code;
    // ( یا [ باز مانده: آخر همان خط
    for (const o of stack.filter(x => x.c !== '{').reverse()) {
      let end = mask.indexOf('\n', o.i); if (end < 0) end = mask.length;
      const tail = /[\s;:{]*$/.exec(mask.slice(o.i + 1, end))[0].length;
      edits.push({ i: end - tail, del: 0, ins: OPEN[o.c] }); notes.push(`«${OPEN[o.c]}» جاافتاده اضافه شد (خط ${line(code, o.i)})`);
    }
    for (const e of edits.sort((a, b) => b.i - a.i)) out = out.slice(0, e.i) + e.ins + out.slice(e.i + e.del);
    const braces = stack.filter(x => x.c === '{').length;
    if (braces) { out = out.replace(/\s*$/, '') + '\n' + '}\n'.repeat(braces); notes.push(`${braces} «}» در پایان اضافه شد؛ جایش را بررسی کن`); }
    return out;
  }
  const line = (s, i) => s.slice(0, i).split('\n').length;

  const parses = js => { try { new Function(js); return true; } catch { return false; } };
  function script(js, notes) {
    if (parses(js)) { const n = [], t = typos(js, 'js', n); if (parses(t)) { notes.push(...n); return t; } return js; }
    if (/^\s*(import|export)\b|\bawait\b/m.test(js)) return js;
    const n = [], out = brackets(typos(js, 'js', n), 'js', n);
    if (parses(out)) { notes.push(...n); return out; }
    const m = [], typed = typos(js, 'js', m), mask = bare(typed, 'js'), stack = [], add = [];
    for (let i = 0; i < mask.length; i++) {
      const c = mask[i];
      if (c === '[' || c === '(') stack.push(c); else if (c === ']' || c === ')') stack.pop();
      else if (c === ';' && stack.length && !/for\s*\([^)]*$/.test(mask.slice(0, i))) while (stack.length) add.push([i, stack.pop() === '[' ? ']' : ')']);
    }
    const second = add.reverse().reduce((s, [i, x]) => s.slice(0, i) + x + s.slice(i), typed);
    if (add.length && parses(second)) { notes.push(...m, 'پرانتز/کروشه‌ی جاافتاده پیش از «;» بسته شد'); return second; }
    notes.push('یک بخش خطای نحوی دارد که اصلاح مطمئنی برایش نداشتم؛ دست نزدم');
    return js;
  }

  function python(code, notes) {
    if (/^\t+/m.test(code)) code = code.replace(/^\t+/gm, t => '    '.repeat(t.length)), notes.push('تب‌ها به ۴ فاصله تبدیل شدند');
    code = code.replace(/^(\s*)print[ \t]+(?![(=\s])(.+?)\s*$/gm, (_, s, x) => (notes.push('print به شکل تابع نوشته شد'), `${s}print(${x})`));
    code = brackets(typos(code, 'py', notes), 'py', notes);
    const mask = bare(code, 'py').split('\n'); let depth = 0;
    return code.split('\n').map((l, i) => {
      const m = mask[i], start = depth;
      for (const c of m) depth += '([{'.includes(c) ? 1 : ')]}'.includes(c) ? -1 : 0;
      if (!start && !depth && /^\s*(if|elif|else|for|while|def|class|try|except|finally|with)\b/.test(m) && !m.includes(':') && !/\\\s*$/.test(m)) {
        notes.push(`دونقطه «:» در خط ${i + 1} اضافه شد`);
        const hash = l.indexOf('#', m.trimEnd().length);
        return hash < 0 ? l.trimEnd() + ':' : l.slice(0, hash).trimEnd() + ':  ' + l.slice(hash);
      }
      return l;
    }).join('\n');
  }
  function css(code, notes) {
    let out = code.replace(/([\w-]+[ \t]*:[ \t]*[^;{}\n:]+?)([ \t]*)\n(?=[ \t]*([\w-]+[ \t]*:|\}))/g, (m, d) => (notes.push('«;» جاافتاده اضافه شد: ' + d.trim()), d + ';\n'));
    return brackets(out, 'js', notes);
  }
  function html(code, notes) {
    const VOID = /^(br|hr|img|input|meta|link|source|area|base|col|embed|wbr|!doctype)$/i, OPTIONAL = /^(li|p|td|tr|th|option|thead|tbody)$/i;
    const stack = []; let out = '', last = 0;
    for (const m of code.matchAll(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<\/?([a-zA-Z!][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*>/g)) {
      const tag = m[2]?.toLowerCase(); if (!tag || VOID.test(tag) || m[0].endsWith('/>')) continue;
      if (m[0][1] !== '/') { stack.push(tag); continue; }
      const at = stack.lastIndexOf(tag);
      if (at < 0) { out += code.slice(last, m.index); last = m.index + m[0].length; notes.push(`</${tag}> اضافه حذف شد`); continue; }
      const open = stack.splice(at).slice(1).reverse().filter(t => !OPTIONAL.test(t));
      if (open.length) { out += code.slice(last, m.index) + open.map(t => `</${t}>`).join(''); last = m.index; notes.push('تگ بسته‌نشده بسته شد: ' + open.join('، ')); }
    }
    out += code.slice(last);
    // کد داخل <script> هم مثل فایل جاوااسکریپت بررسی می‌شود
    out = out.replace(/(<script(?![^>]*type=["'](?!module|text\/javascript))[^>]*>)([\s\S]*?)(<\/script>)/gi, (m, a, js, b) => js.trim() ? a + script(js, notes) + b : m);
    const open = stack.reverse().filter(t => !OPTIONAL.test(t));
    if (open.length) { out = out.replace(/\s*$/, '\n') + open.map(t => `</${t}>`).join('\n') + '\n'; notes.push('در پایان بسته شد: ' + open.join('، ')); }
    if (!/<!doctype/i.test(out)) out = '<!doctype html>\n' + out, notes.push('<!doctype html> اضافه شد');
    if (/<head[^>]*>/i.test(out) && !/name=["']viewport/i.test(out)) out = out.replace(/<head[^>]*>/i, '$&\n<meta name="viewport" content="width=device-width,initial-scale=1">'), notes.push('متای viewport اضافه شد');
    return out;
  }

  function fix(code, lang = detect(code)) {
    const notes = [], warnings = [];
    let out = code.replace(/\r\n?/g, '\n').replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
    if (out !== code.replace(/\r\n?/g, '\n')) notes.push('نقل‌قول‌های تایپوگرافی به ساده تبدیل شدند');
    out = lang === 'py' ? python(out, notes) : lang === 'css' ? css(out, notes) : lang === 'html' ? html(out, notes) : script(out, notes);
    if (lang === 'js') {
      const m = bare(out, 'js');
      if (!/^\s*(import|export)\b/m.test(m)) try { new Function(out); } catch (e) { if (!/await|unsafe-eval|Content Security/.test(e.message)) warnings.push('هنوز خطای نحوی دارد: ' + e.message); }
      if (/[^=!<>]==[^=]|!=[^=]/.test(m)) warnings.push('== یا != دیدم؛ معمولاً === و !== امن‌ترند (خودکار عوض نکردم)');
      if (/\bvar\s/.test(m)) warnings.push('var دیدم؛ let یا const بهتر است');
      if (/\beval\s*\(/.test(m)) warnings.push('eval خطرناک است');
      if (/innerHTML\s*\+?=/.test(m)) warnings.push('innerHTML با متن کاربر ناامن است');
    }
    if (lang === 'py' && /except\s*:/.test(out)) warnings.push('except خالی خطاها را پنهان می‌کند');
    return { code: out, lang, notes: [...new Set(notes)], warnings };
  }
  const api = { fix, detect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoderFix = api;
})(typeof window !== 'undefined' ? window : globalThis);
