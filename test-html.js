// node test-html.js
const S = require('./sources.js'); let f = 0;
const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) f++; };
const t = S.htmlText('<style>.a{}</style><h1>الگوریتم ژنتیک</h1><p>روشی برای بهینه&zwnj;سازی</p><script>const d={x:"جهش برای حفظ تنوع جمعیت به کار می‌رود.",y:"abc"};</script>');
ok(t.includes('الگوریتم ژنتیک') && t.includes('بهینه\u200cسازی'), 'متن صفحه و نیم‌فاصله');
ok(t.includes('حفظ تنوع') && !t.includes('const') && !t.includes('.a{'), 'متن فارسی اسکریپت، بدون کد');
process.exit(f);
