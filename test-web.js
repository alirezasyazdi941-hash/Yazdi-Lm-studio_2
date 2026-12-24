// node test-web.js — با اینترنتِ ساختگی
global.window = global;
const W = require('./web.js'); let f = 0;
const ok = (c, m, x) => { f += !c; console.log(c ? '✓' : '✗', m, c ? '' : '→ ' + JSON.stringify(x)); };
const PAGE = 'گربه جانوری پستاندار است.\nهر گربه پستاندار است.\nهر پستاندار مهره‌دار است.\nپشمک گربه است.\nتابع تعلق به هر عضو عددی بین صفر و یک نسبت می‌دهد.';
const json = o => ({ ok: true, json: async () => o, text: async () => JSON.stringify(o) });
let asked = [], allowed = false;
W.setup({ allow: () => allowed, fetch: async u => {
  asked.push(u);
  if (u.includes('list=search')) return json({ query: { search: [{ title: 'گربه' }] } });
  if (u.includes('prop=extracts')) return json({ query: { pages: { 1: { title: 'گربه', extract: PAGE } } } });
  if (u.startsWith('https://r.jina.ai/')) return { ok: true, text: async () => '# عنوان\n[پیوند](http://x.y) ' + PAGE };
  throw Error('Failed to fetch');   // مانند CORS
} });
(async () => {
  let r = await W.run('وب: تابع تعلق چیست؟');
  ok(/تابع تعلق به هر عضو/.test(r.text) && r.links[0].url.includes('wikipedia.org'), 'جست‌وجو، پاسخ و پیوند', r.text);
  r = await W.run('استنتاج: آیا پشمک مهره‌دار است؟');
  ok(/^\*\*بله/.test(r.text) && r.steps.some(s => s.includes('هر پستاندار')), 'استنتاج زنجیره‌ای از صفحه', r);
  r = await W.run('استنتاج: آیا پشمک پرنده است؟');
  ok(/نمی‌توانم نتیجه/.test(r.text), 'بدون دلیل، حدس نمی‌زند', r.text);
  asked = []; r = await W.run('بخوان: https://example.com/a');
  ok(/اجازه|واسطه/.test(r.text) && !asked.some(u => u.startsWith('https://r.jina.ai/')), 'بدون اجازه به واسطه نمی‌رود', r.text);
  allowed = true; r = await W.run('https://example.com/a تابع تعلق چیست');
  ok(/تابع تعلق/.test(r.text) && !/\]\(/.test(r.text), 'خواندن با واسطه و پاک‌سازی', r.text);
  ok(!W.safeURL('http://192.168.1.1/') && !W.safeURL('http://localhost/') && !W.safeURL('javascript:alert(1)') && !W.safeURL('https://a:b@site.com/'), 'نشانی‌های خصوصی رد می‌شوند');
  ok(!W.match('سلام') && W.match('وب: ایران'), 'تشخیص دستور');
  process.exit(f ? 1 : 0);
})();
