/* دستیار کدنویسی (قالب‌محور و آفلاین)
   «… سایت/فروشگاه/ماشین حساب … بساز»  ← فایل کامل HTML
   «کد: مرتب‌سازی سریع»               ← الگوریتم آماده
   «بررسی کد: …»                       ← خطای نحوی و نکته‌ها
   نتیجه در کنواس باز می‌شود. این مدل زبانی نیست؛ فقط چیزهای داخل قالب‌ها را می‌سازد. */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const sites = () => node ? require('./coder-site.js') : root.CoderSite, lib = () => node ? require('./coder-lib.js') : root.CoderLib;
  const projects = () => node ? require('./coder-projects.js') : root.CoderProjects, fixer = () => node ? require('./coder-fix.js') : root.CoderFix;
  const FIX = /^\s*(رفع[\s‌]*خطا|دیباگ|فیکس|اصلاح کد|debug|fix)\s*(کن)?\s*:/i;
  /* سایت ساخته‌شده به سه فایل خوانا شکسته می‌شود */
  const split = art => {
    const m = /^([\s\S]*?)<style>([\s\S]*?)<\/style>([\s\S]*?)<script>\n([\s\S]*)\n<\/script>([\s\S]*)$/.exec(art.code); if (!m) return art;
    const file = (name, code) => ({ name, lang: name.split('.').pop(), code });
    return { title: art.title, lang: 'html', files: [file('index.html', m[1] + '<link rel="stylesheet" href="style.css">' + m[3] + '<script src="app.js"></script>' + m[5]), file('style.css', m[2].replace(/\}/g, '}\n').replace(/\n+/g, '\n')), file('app.js', m[4] + '\n')] };
  };
  const SITE = /(سایت|فروشگاه|لندینگ|صفحه[\s‌]*وب|وب[\s‌]*اپ|اپلیکیشن|ماشین[\s‌]*حساب|لیست کار|کارنامه|وبلاگ)/;
  const ASK = /(بساز|طراحی کن|بنویس|درست کن|بده|میخوام|می‌خوام|میخواهم|می‌خواهم)(?![\u0621-\u06CC])/;
  const norm = s => String(s).replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();

  function kind(q) {
    if (/^\s*بررسی[\s‌]*کد\s*:/.test(q)) return 'check';
    if (FIX.test(q)) return 'fix';
    if (/^\s*کد\s*:/.test(q)) return 'code';
    if (/^\s*(ابزار|یاد|چطور|چگونه|وب:|بخوان:)/.test(q) || !ASK.test(q)) return null;
    const project = projects().find(q);
    if (project && (!SITE.test(q) || /Angular|Vite|WebGL|WebAssembly|پایتون/.test(project.group))) return 'code';
    if (SITE.test(q)) return 'site';
    return /(کد|الگوریتم|تابع)/.test(q) && lib().find(q) ? 'code' : null;
  }

  /* بررسی: فقط تجزیه می‌شود، هیچ کدی اجرا نمی‌شود */
  function check(code) {
    const notes = [], isHTML = /<\w+[^>]*>/.test(code) && /<\/\w+>/.test(code), isPy = !isHTML && /^\s*(def |import |from |class \w+.*:\s*$)/m.test(code);
    const bare = code.replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, '""').replace(isPy ? /#.*$/gm : /\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
    for (const [a, b] of ['()', '[]', '{}']) { const d = bare.split(a).length - bare.split(b).length; if (d) notes.push(`${d > 0 ? 'کم' : 'زیاد'} است: «${b}» — ${Math.abs(d)} عدد`); }
    if (isHTML) {
      for (const tag of ['div', 'span', 'section', 'ul', 'li', 'p', 'a', 'button', 'script', 'style', 'form']) {
        const d = (code.match(new RegExp(`<${tag}(?=[\\s>])`, 'gi')) || []).length - (code.match(new RegExp(`</${tag}>`, 'gi')) || []).length;
        if (d) notes.push(`تگ <${tag}> باز و بسته‌اش برابر نیست (${Math.abs(d)})`);
      }
      if (!/<!doctype/i.test(code)) notes.push('<!doctype html> ندارد');
      if (!/name=["']viewport/i.test(code)) notes.push('متای viewport ندارد؛ روی موبایل ریز می‌شود');
    } else if (isPy) {
      code.split('\n').forEach((l, i) => { if (/^\s*(if|elif|else|for|while|def|class|try|except|with)\b/.test(l) && !/:\s*(#.*)?$/.test(l) && !/[([{,\\]\s*$/.test(l) && !/:\s*\S/.test(l)) notes.push(`خط ${i + 1}: دونقطه «:» ندارد`); });
      if (/^\t/m.test(code) && /^ /m.test(code)) notes.push('تب و فاصله برای تورفتگی قاطی شده‌اند');
    } else {
      try { new Function(code); } catch (e) { if (!/import|export|await/.test(e.message)) notes.push('خطای نحوی: ' + e.message); }
      if (/[^=!<>]==[^=]/.test(bare)) notes.push('به‌جای == از === استفاده کن');
      if (/\bvar\s/.test(bare)) notes.push('به‌جای var از let یا const استفاده کن');
      if (/\beval\s*\(/.test(bare)) notes.push('eval خطرناک است');
      if (/innerHTML\s*=/.test(bare)) notes.push('اگر متن از کاربر می‌آید، innerHTML ناامن است؛ textContent بهتر است');
    }
    return { lang: isHTML ? 'html' : isPy ? 'py' : 'js', notes };
  }

  function solve(input) {
    const q = norm(input), k = kind(q);
    if (!k) return null;
    if (k === 'check' || k === 'fix') {
      const code = input.replace(k === 'fix' ? FIX : /^\s*بررسی[\s‌]*کد\s*:/, '').replace(/^\s*```\w*\n?|```\s*$/g, '').trim();
      if (!code) return { text: 'کد را بعد از دونقطه بچسبان.', steps: ['کدی دریافت نشد'], src: 'کدنویسی' };
      if (k === 'check') { const r = check(code); return { text: r.notes.length ? 'این‌ها را دیدم:\n' + r.notes.map(n => '• ' + n).join('\n') + '\n\nبرای اصلاح خودکار بنویس: رفع خطا: …' : 'خطای ساختاری روشنی ندیدم. این به معنی درست‌بودن منطق برنامه نیست.', steps: ['تشخیص زبان: ' + r.lang, 'بررسی ساختار، بدون اجرای کد'], src: 'کدنویسی', art: { title: 'کد تو', lang: r.lang, code } }; }
      const r = fixer().fix(code);
      const out = [r.notes.length ? 'اصلاح شد:\n' + r.notes.map(n => '• ' + n).join('\n') : 'خطای ساختاری قابل اصلاح خودکار پیدا نکردم.', r.warnings.length ? 'بررسی کن:\n' + r.warnings.map(n => '• ' + n).join('\n') : '', 'خطاهای منطقی برنامه را تشخیص نمی‌دهم.'].filter(Boolean).join('\n\n');
      return { text: out, steps: ['تشخیص زبان: ' + r.lang, 'اصلاح نحوی و غلط تایپی', 'بررسی دوباره، بدون اجرای کد'], src: 'کدنویسی', art: { title: 'کد اصلاح‌شده', lang: r.lang, code: r.code } };
    }
    if (k === 'site') { const r = sites().build(q); return { ...r, art: split(r.art), src: 'کدنویسی' }; }
    const wantAlgo = /الگوریتم|تابع تعلق|مرتب|جستجو|دایکسترا|pso|ژنتیک|فیبوناچی|bfs|اعداد اول/i.test(q);
    const project = !wantAlgo && projects().find(q);
    if (project) return { text: `**${project.group}: ${project.name}** — ${project.files.length} فایل.\n${project.note || ''}`, steps: ['تشخیص زبان و نوع', 'ساخت از قالب ماژولار'], src: 'کدنویسی', art: { title: project.group + ' — ' + project.name, lang: project.files[0].lang, files: project.files } };
    const found = lib().find(q);
    if (!found) return { text: 'این مورد را در قالب‌ها ندارم. موجودها:\n' + projects().list() + '\n**الگوریتم‌ها:** ' + lib().names().join('، '), steps: ['جستجو در کتابخانهٔ کد'], src: 'کدنویسی' };
    return { text: `**${found.name}** (${found.lang === 'py' ? 'پایتون' : 'جاوااسکریپت'}) آماده است.\n${found.note}`, steps: ['کتابخانهٔ کد آمادهٔ آزموده'], src: 'کدنویسی', art: { title: found.name, lang: found.lang, code: found.code } };
  }
  const api = { solve, kind, check };
  if (node) module.exports = api; else root.CODER = api;
})(typeof window !== 'undefined' ? window : globalThis);
