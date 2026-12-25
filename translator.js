/* دستیار مترجم (موتور مترجم نادر): متن بلند آنلاین (MyMemory)، واژه و عبارت آفلاین (nader-lex.json + lex-fa-en.json). */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const norm = (node ? require('./brain-intent.js') : root.BrainIntent).normalize;
  const LANG = { fa: 'فارسی|persian|farsi', en: 'انگلیسی|english', ar: 'عربی|arabic', tr: 'ترکی|turkish', fr: 'فرانسوی|فرانسه|french', de: 'آلمانی|german', es: 'اسپانیایی|spanish', ru: 'روسی|russian' };
  const ANY = Object.values(LANG).join('|');
  const code = n => n && Object.keys(LANG).find(k => RegExp(`^(?:${LANG[k]})$`, 'i').test(n));
  const key = s => norm(s).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const detect = t => (t.match(/[a-z]/gi) || []).length > (t.match(/[\u0600-\u06ff]/g) || []).length
    ? 'en' : /[а-я]/i.test(t) ? 'ru' : 'fa';

  /** درخواست ترجمه ← { text, to, from, explicit } یا null */
  function parse(raw) {
    const s = String(raw || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').trim();
    const make = (text, to, header = '', explicit = true) => {
      text = (text || '').trim().replace(/^[«"]([\s\S]*)[»"]$/, '$1');
      const from = code((new RegExp(`(?:از|from) (${ANY})`, 'i').exec(header) || [])[1]) || detect(text);
      return { text, from, to: code(to) || (from === 'fa' ? 'en' : 'fa'), explicit };
    };
    const target = h => (new RegExp(`(?:به|to|into|in) (?:زبان )?(${ANY})`, 'i').exec(h) || [])[1];
    if (/^(?:لطفا )?(?:این )?(?:(?:متن|فایل) )?(?:را |رو )?ترجمه ?(?:کن|کنید)?[.!]?$/.test(s)) return null;
    if (/^(?:لطفا )?ترجمه(?:ی|\u200cی)? کامل(?: (?:کن|کنید))?[.!]?$/.test(s)) return null;
    let m = /^([^:\n]{0,70}?(?:ترجمه|translate)[^:\n]{0,40}?)(?::|\n)([\s\S]+)$/i.exec(s);
    if (m) return make(m[2], target(m[1]), m[1]);
    m = new RegExp(`^([\\s\\S]+?)\\s+(?:را |رو )?(?:(?:به|در) (?:زبان )?(${ANY}) )?ترجمه ?(?:کن|کنید)[.!]?$`).exec(s);
    if (m && !/^(?:لطفا )?(?:این )?(?:متن|فایل)?$/.test(m[1])) return make(m[1], m[2]);
    m = /^(?:لطفا )?ترجمه ?(?:کن|کنید) ([\s\S]+)$/.exec(s);
    if (m) return make(m[1], target(m[1]));
    const one = s.replace(/[؟?!.]+$/, '');
    for (const re of [
      new RegExp(`^(?:معنی|ترجمه(?:ی)?) (?:کلمه |واژه |عبارت )?(.+?)(?: (?:به|در) (${ANY}))?(?: (?:چیست|چیه|چی می ?شود|چی میشه))?$`),
      new RegExp(`^([\\s\\S]+?) (?:به|در) (?:زبان )?(${ANY})(?: (?:چی|چه) .*)?$`),
      new RegExp(`^(?:translate|meaning of|how do you say) ([\\s\\S]+?)(?: (?:to|into|in) (${ANY}))?$`, 'i'),
      new RegExp(`^([\\s\\S]+?) (?:in|to) (${ANY})$`, 'i'),
      /^what does (.+?) mean.*$/i, /^(.+?) یعنی (?:چه|چی)$/
    ]) { m = re.exec(one); if (m) return make(m[1], m[2], '', false); }
    return null;
  }

  /* MyMemory هر درخواست را تا ۵۰۰ بایت می‌پذیرد؛ برش بر اساس بایت است، نه نویسه */
  const bytes = s => new TextEncoder().encode(s).length;
  function chunk(line, max = 450) {
    const out = []; let buf = '';
    for (const word of line.match(/\S+\s*/g) || []) {
      const full = bytes(buf + word) > max;
      if (full && buf) {
        const cut = /^([\s\S]*[.!?؟۔]\s+)([\s\S]*)$/.exec(buf);
        out.push((cut ? cut[1] : buf).trim()); buf = cut ? cut[2] : '';
      }
      buf += word;
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  const entities = t => t.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  /* یک تکه (تا ۵۰۰ بایت). ترجمه‌ی ماشینی بر حافظه‌ی ترجمه‌ی مردمی مقدم است (آن گاهی پرت است) */
  async function one(c, from, to, email) {
    const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(c)}&langpair=${from}|${to}` + (email ? '&de=' + encodeURIComponent(email) : ''), { signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => null);
    const got = data?.responseData?.translatedText;
    if (res.status === 429 || +data?.responseStatus === 429 || /MYMEMORY WARNING|USED ALL AVAILABLE/i.test(got + ' ' + data?.responseDetails)) throw Object.assign(Error('سهمیه‌ی روزانه‌ی MyMemory تمام شد'), { quota: true });
    if (!res.ok || +data?.responseStatus !== 200 || !got) throw Error(data?.responseDetails || 'network');
    const mt = (data.matches || []).find(m => m['created-by'] === 'MT!' && m.translation);
    return entities(mt ? mt.translation : got);
  }
  async function online(text, from, to) {
    const lines = [];
    for (const line of text.split('\n')) {
      const parts = [];
      for (const c of chunk(line)) parts.push(await one(c, from, to));
      lines.push(parts.join(' '));
    }
    return lines.join('\n');
  }

  /** ترجمهٔ آفلاین: بلندترین عبارت شناخته‌شده اول (تا ۷ واژه) */
  async function offline(text, from, to, load) {
    const map = new Map();
    const add = (a, b) => { if (a && b) { const k = key(a); if (!map.has(k)) map.set(k, new Set()); map.get(k).add(b); } };
    for (const c of await load('nader-lex.json')) {
      if (typeof c === 'string') { const p = c.split('|').map(x => x.trim()), i = ['en', 'fa', 'ar', 'tr', 'fr', 'de', 'es', 'ru']; add(p[i.indexOf(from)], p[i.indexOf(to)]); }
      else for (const a of [c.base?.[from], ...Object.values(c.variants?.[from] || {})]) add(a, c.base?.[to]);
    }
    if ([from, to].sort().join() === 'en,fa') for (const [fa, en] of (await load('lex-fa-en.json')).pairs) from === 'fa' ? add(fa, en) : add(en, fa);
    const words = key(text).split(' '), single = map.get(key(text));
    if (single) return { text: [...single].join('، '), unknown: [] };
    const out = [], unknown = [];
    for (let i = 0; i < words.length;) {
      let n = Math.min(7, words.length - i);
      while (n && !map.has(words.slice(i, i + n).join(' '))) n--;
      if (n) out.push([...map.get(words.slice(i, i + n).join(' '))][0]); else { out.push(words[i]); unknown.push(words[i]); n = 1; }
      i += n;
    }
    return { text: out.join(' '), unknown, total: words.length };
  }

  async function translate({ text, from, to }, load) {
    if (from === to) return { text, confidence: 0.9, src: 'مترجم', steps: ['زبان مبدأ و مقصد یکی است'] };
    const short = !text.includes('\n') && text.split(/\s+/).length <= 3;
    const local = await offline(text, from, to, load);
    if (short && !local.unknown.length) return { text: `«${text}» ← **${local.text}**`, confidence: 0.95, src: 'مترجم', steps: ['واژه‌نامهٔ داخلی'] };
    try {
      return { text: await online(text, from, to), confidence: 0.9, src: 'مترجم', steps: [`ترجمهٔ ماشینی آنلاین (MyMemory) ${from} ← ${to}`, 'متن برای ترجمه به سرویس MyMemory فرستاده شد'] };
    } catch (e) {
      const some = local.unknown.length < (local.total || 1);
      return {
        text: some ? `ترجمهٔ آنلاین در دسترس نیست؛ این ترجمهٔ واژه‌به‌واژه و ناقص است:\n\n${local.text}` + (local.unknown.length ? `\n\nناشناخته: ${local.unknown.slice(0, 15).join('، ')}` : '')
          : 'ترجمهٔ آنلاین در دسترس نیست و واژه‌نامهٔ آفلاین این متن را پوشش نمی‌دهد. اینترنت را بررسی کن و دوباره بفرست.',
        confidence: 0.6, src: 'مترجم', unknown: !some, steps: ['خطای سرویس آنلاین: ' + e.message]
      };
    }
  }

  const expert = load => ({
    id: 'translator', title: 'مترجم',
    bid: a => { const p = parse(a.raw); if (!p || !p.text) return 0; return p.explicit ? 1 : /[a-z]/.test(p.text) || a.flags.has('translate') && !/یعنی/.test(a.text) ? 0.9 : 0.55; },
    run: a => {
      const p = parse(a.raw);
      // «X یعنی چی» و «معنی X» بدون زبان مقصد شاید سؤال دانشی باشد
      if (!p.explicit && (/یعنی/.test(a.text) || /معنی/.test(a.text) && !/انگلیسی|فارسی/.test(a.text)) && p.from === 'fa') return null;
      return translate(p, load);
    }
  });

  /** برای فایل پیوست: «ترجمه کن» یا «به انگلیسی ترجمه کن» */
  function file(q, body, load) {
    if (!/ترجمه|translate/i.test(q || '')) return null;
    const from = detect(body), to = code((new RegExp(`(?:به|to|into) (?:زبان )?(${ANY})`, 'i').exec(q) || [])[1]) || (from === 'fa' ? 'en' : 'fa');
    const cut = body.length > 4000;
    return translate({ text: body.slice(0, 4000), from, to }, load).then(r => (cut ? { ...r, text: r.text + '\n\n(فقط ۴۰۰۰ نویسهٔ اول ترجمه شد.)' } : r));
  }

  const api = { expert, parse, chunk, translate, file, one };
  if (node) module.exports = api; else root.Translator = api;
})(typeof window !== 'undefined' ? window : globalThis);
