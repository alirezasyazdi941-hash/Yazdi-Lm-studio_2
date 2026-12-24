// node test-grammar.js
global.window = global; require('./chunks.js'); global.FaToken = require('./fa-token.js');
const T = require('./tokenizer.js'), G = require('./grammar.js'); let f = 0;
const ok = (c, m, x) => { f += !c; console.log(c ? '✓' : '✗', m, c ? '' : '→ ' + x); };
let r = G.analyze('علی کتاب را در کتابخانه خواند.');
ok(/فاعل\): علی/.test(r) && /مفعول: کتاب/.test(r) && /متمم.*در کتابخانه/.test(r) && /فعل: خواند — گذشته/.test(r), 'نقش‌ها', r);
r = G.analyze('هوا سرد است'); ok(/نهاد.*هوا/.test(r) && /مسند: سرد/.test(r), 'جملهٔ ربطی', r);
r = G.analyze('ما درس را می‌خوانیم'); ok(/ما \(اول/.test(r) && /حال/.test(r), 'شخص فعل', r);
r = G.analyze('مسئله را حل کردم'); ok(/مرکب: حل کردم/.test(r) && /من/.test(r), 'فعل مرکب', r);
let e = G.edit('من كتاب ها را می خوانند ,خیلی خوب است');
ok(e.text.includes('کتاب‌ها') && e.text.includes('می‌خوانند') && e.warnings.length === 1, 'ویرایش و هشدار', JSON.stringify(e));
ok(!G.edit('ما می‌رویم.').warnings.length && G.edit('می ناب است').text === 'می ناب است', 'بدون هشدار و تغییر بیجا', '');
ok(!/[\uE000-\uF8FF]/.test(T.clean('کاربرد \uF0D8 آموزش')) && T.clean('کاربرد \uF0D8 آموزش').includes('•'), 'مربع‌های PDF', '');
const glued = T.clean('بطورتصادفیچندژنانتخابومقدارتصادفیکوچکیرااضافهیاکمنمائید'); ok(glued.split(' ').length > 8, 'کلمه‌های چسبیده', glued);
console.log('   ', glued);
ok(T.clean('دانشگاه و بهینه‌سازی') === 'دانشگاه و بهینه‌سازی', 'متن سالم دست نمی‌خورد', '');
ok(T.solve('توکن: علی رفت').text.includes('رفت') && G.solve('سلام') === null, 'دستورها', '');
process.exit(f ? 1 : 0);
