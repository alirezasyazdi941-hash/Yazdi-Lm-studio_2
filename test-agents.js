// node test-agents.js
const A = require('./agents.js'), C = require('./coder.js'), S = require('./assistant.js'), T = require('./fa-token.js'), F = require('./coder-fix.js'); let f = 0;
const ok = (c, m) => { f += !c; console.log(c ? '✓' : '✗', m); };
const r = A.command('آزمایش دستیارها', t => require('./wordmath.js').solve(t) || C.solve(t) || S.solve(t)); console.log(r.text);
ok(!r.text.includes('❌'), 'همه‌ی آزمون‌ها');
ok(A.route('یک سایت فرش فروشی بساز').ids.join() === 'code,site', 'مسیر سایت');
ok(A.route('سایت نمی‌خواهم').denied.includes('سایت'), 'نفی');
ok(!A.clean('سایت نمی‌خواهم، کد: مرتب سازی سریع').includes('سایت'), 'حذف بند منفی');
ok(A.add('math', { id: 'stat', title: 'آمار', words: ['میانگین|متوسط'] }) && A.route('متوسط اعداد').ids.includes('stat'), 'افزودن زیردستیار');
const good = 'const re = /[\\])}"\']/g; const f = (a) => a.replace(re, "");';
ok(F.fix(good, 'js').code === good, 'کد سالم دست نمی‌خورد');
ok(F.fix('<!doctype html><script>' + good + '</script>', 'html').code.includes(good), 'اسکریپت سالم دست نمی‌خورد');
ok(/\[1, 2\];/.test(F.fix('const a = [1, 2;', 'js').code), 'خطای ساده اصلاح می‌شود');
process.exit(f ? 1 : 0);
