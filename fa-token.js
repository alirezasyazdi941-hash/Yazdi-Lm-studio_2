/* توکن‌ساز فارسی: متن ← توکن‌های خوانا با نقش دستوری
   توکن = {text, type: 'واژه'|'عدد'|'نشانه', pos: نقش, lemma: ریشه, feats: [ویژگی‌ها]}
   دستور در گفتگو:  «توکن: علی کتاب‌هایش را نخرید» */
(function (root) {
  /* ---- ۱) گفتاری ← نوشتاری (فقط موارد بی‌ابهام) ---- */
  const SPOKEN = { 'اگه': 'اگر', 'رو': 'را', 'چیه': 'چیست', 'کیه': 'کیست', 'میشه': 'می‌شود', 'نمیشه': 'نمی‌شود', 'میره': 'می‌رود', 'نمیره': 'نمی‌رود', 'بارون': 'باران', 'خونه': 'خانه', 'دیگه': 'دیگر', 'اونا': 'آنها', 'اینا': 'اینها', 'میده': 'می‌دهد', 'نمیده': 'نمی‌دهد', 'میکنه': 'می‌کند', 'نمیکنه': 'نمی‌کند' };
  // «ببارِه / می‌کنه» ← «ببارد / می‌کند» (فقط بن‌های پرکاربرد)
  const SPOKEN_VERB = /(^|\s)((?:ن?می[\s\u200c]?|ب)(?:بار|خوان|کن|شو|دان|خور|زن|ساز|گیر|مان|رس|بین|نویس|خر))ه(?=$|[\s.,،؟?!])/g;
  const colloquial = s => String(s).replace(SPOKEN_VERB, '$1$2د').replace(/[^\s.,،؛;:!؟?«»()]+/g, w => Object.hasOwn(SPOKEN, w) ? SPOKEN[w] : w);

  /* ---- ۲) واژگان دستوری ---- */
  const CLASSES = {
    'سور': 'هر همه تمام هیچ بعضی برخی',
    'حرف ربط': 'و یا اگر پس اما ولی مگر چون زیرا که تا',
    'حرف اضافه': 'از به با در برای بر بدون',
    'نشانهٔ مفعول': 'را',
    'ضمیر': 'من تو او ما شما انها ان این وی',
    'واژهٔ پرسشی': 'ایا چه چیست کیست کی کجا چرا چگونه چطور چند کدام',
    'فعل ربطی': 'است هست هستند باشد باشند بود بودند شود شوند',
    'فعل ربطی منفی': 'نیست نیستند نباشد نباشند نبود نبودند نشود نشوند',
  };
  const POS = new Map(); for (const [pos, list] of Object.entries(CLASSES)) for (const w of list.split(' ')) POS.set(w, pos);
  const PAST = new Set('رفت امد خرید دید خواند نوشت داد گرفت گفت کرد شد خورد ساخت فروخت زد برد اورد ماند رسید نشست خوابید دوید پرید شنید فهمید دانست توانست خواست افتاد گذاشت برداشت بست شکست پخت شست'.split(' '));
  const PRESENT = /^(دار|کن|رو|ای|اید|خوان|دان|ده|گیر|گوی|شو|خور|ساز|فروش|زن|بر|اور|مان|رس|نشین|خواب|دو|پر|شنو|فهم|توان|خواه|افت|گذار|بند|شکن|پز|شوی|بین|نویس|خر|بار|تاب|وز|جوش|سوز|روی)(م|ی|د|یم|ید|ند)$/;

  /* ---- ۳) صرف فعل ---- */
  function verb(w) {
    let s = w, neg = false, mood = '';
    if (/^نمی.{2,}/.test(s)) s = s.slice(3), neg = true, mood = 'استمراری';
    else if (/^می.{2,}/.test(s)) s = s.slice(2), mood = 'استمراری';
    else if (/^ن.{2,}/.test(s) && known(s.slice(1))) s = s.slice(1), neg = true;
    else if (/^ب.{2,}/.test(s) && PRESENT.test(s.slice(1))) s = s.slice(1), mood = 'التزامی';
    const past = PAST.has(s) || (/(م|ی|یم|ید|ند)$/.test(s) && PAST.has(s.replace(/(م|ی|یم|ید|ند)$/, '')));
    if (!past && !PRESENT.test(s) && !mood) return null;
    const stem = past ? (PAST.has(s) ? s : s.replace(/(م|ی|یم|ید|ند)$/, '')) : s.replace(/ند$/, 'د');
    return { stem, neg, past, mood };
  }
  const known = s => PAST.has(s) || PRESENT.test(s);

  /* ---- ۴) توکن‌سازی ---- */
  const prep = s => colloquial(s).normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[آأإ]/g, 'ا').replace(/[\u064B-\u065F\u0640]/g, '')
    .replace(/(^|\s)(ن?می)[\s\u200c]+/g, '$1$2').replace(/[\s\u200c]+(هایی|های|ها|ترین|تر)(?=$|[\s.،؟?!:])/g, '‌$1');
  function word(text) {
    const feats = [];
    let lemma = text.replace(/\u200c/g, ' ');
    if (POS.has(lemma)) return { text, type: 'واژه', pos: POS.get(lemma), lemma, feats };
    const v = verb(lemma.replace(/ /g, ''));
    if (v) return { text, type: 'واژه', pos: 'فعل', lemma: v.stem, feats: [v.past ? 'گذشته' : 'حال', v.mood, v.neg ? 'منفی' : ''].filter(Boolean) };
    let m;
    if ((m = /^(.{2,}?) ?(هایی|های|ها)(یش|یم|یت|شان|تان|مان)?$/.exec(lemma))) lemma = m[1], feats.push('جمع', ...(m[3] ? ['ضمیر پیوسته: ' + m[3]] : []));
    else if ((m = /^(.{2,}?) ?(ترین|تر)$/.exec(lemma))) lemma = m[1], feats.push(m[2] === 'تر' ? 'برتر' : 'برترین');
    else if (/.{3,}گان$/.test(lemma)) lemma = lemma.replace(/گان$/, 'ه'), feats.push('جمع');
    return { text, type: 'واژه', pos: feats.some(f => f.startsWith('برت')) ? 'صفت' : 'اسم/صفت', lemma, feats };
  }
  function tokenize(input) {
    return (prep(input).match(/[0-9۰-۹]+(?:[.٫][0-9۰-۹]+)?|[\p{L}\u200c]+|[^\s\p{L}0-9۰-۹]/gu) || []).map(t =>
      /^[0-9۰-۹]/.test(t) ? { text: t, type: 'عدد', pos: 'عدد', lemma: t, feats: [] }
        : /^\p{L}/u.test(t) ? word(t) : { text: t, type: 'نشانه', pos: 'نشانه', lemma: t, feats: [] });
  }
  const table = text => tokenize(text).map((t, i) => `${i + 1}. «${t.text}» — ${t.pos}${t.lemma !== t.text ? ' ، ریشه: ' + t.lemma : ''}${t.feats.length ? ' ، ' + t.feats.join(' ، ') : ''}`).join('\n');

  const api = { tokenize, table, verb, colloquial, PAST };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FaToken = api;
})(typeof window !== 'undefined' ? window : globalThis);
