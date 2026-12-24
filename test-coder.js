// node test-coder.js
const C = require('./coder.js'), Lib = require('./coder-lib.js'), S = require('./semantic.js'); let f = 0;
const ok = (c, m, x) => { f += !c; console.log(c ? '✓' : '✗', m, c ? '' : '→ ' + x); };
const q = 'یک وب سایت تعاملی برای فروش اثباب بازی کودکان با وب لنیز و سه بعدی در پنج قسمت و هر قسمت دارای صفحات داخلی و ایندکس دی بی بساز لنیز و تاچ و اسکرول ایبل باشه';
const r = C.solve(q);
ok(r?.art && /فروش اثباب بازی کودکان/.test(r.art.title) && /5 بخش/.test(r.text) && ['data.js','db.js','ui.js','main.js','cube.js','scroll.js'].every(n => r.art.files.some(f => f.name === n)), 'درخواست واقعی کاربر', r?.text);
const js = art => art.files.filter(f => f.lang === 'js').map(f => f.code.replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
for (const x of [q, 'ماشین حساب بساز', 'اپلیکیشن لیست کار بساز', 'یک سایت شخصی بساز']) { try { new Function(js(C.solve(x).art)); ok(true, 'نحو کد ساخته‌شده: ' + x.slice(0, 20)); } catch (e) { ok(false, x, e.message); } }
ok(!JSON.stringify(C.solve('سایت برای "><script>alert(1)</script> بساز').art.files).includes('<script>alert'), 'فرار دادن متن کاربر');
ok(!C.solve('چطور برنامه بنویسم') && !C.solve('استراتژی برنامه نویسی') && !C.solve('ابزار سازی') && !C.solve('یک داستان علمی تخیلی بگو'), 'پیام‌های عادی دزدیده نمی‌شوند');
ok(C.solve('کد الگوریتم ژنتیک بنویس').art.lang === 'py', 'الگوریتم');
ok(C.solve('بررسی کد: function f( { var a = 1 }').text.includes('خطای نحوی'), 'بررسی کد');
const leak = "q: 'کدام درست است؟', options: ['غلط یک', 'غلط دو'], answer: 0, explain: 'نگهداری بهترین جواب‌ها.' }, pros: ['کدنویسی کوتاه', 'هزینه کم'],";
const c = S.clean(leak); ok(!/options|answer|غلط|\['|'\]/.test(c) && /پرسش: کدام/.test(c) && /مزایا: کدنویسی کوتاه/.test(c), 'کد داده به متن خوانا', c);
ok(S.clean('متن ساده: سلام') === 'متن ساده: سلام', 'متن عادی دست نمی‌خورد');
require('fs').writeFileSync('/tmp/lib.json', JSON.stringify(Lib.all.map(x => x.code)));
const P = require('./coder-projects.js'), F = require('./coder-fix.js');
for (const [x, g] of [['کد: وب جی پی ال مکعب', 'WebGL'], ['کد: انگولار لیست کار', 'Angular'], ['یک پروژه ویته بساز', 'Vite'], ['کد پایتون بنویس', 'پایتون'], ['کد: وب اسمبلی', 'WebAssembly'], ['کد: سی اس اس گرید', 'HTML و CSS'], ['کد: جاوا اسکریپت', 'جاوااسکریپت']]) ok(C.solve(x)?.art.title.startsWith(g), x, C.solve(x)?.art?.title);
ok(/فرش فروشی/.test(C.solve('یک سایت فرش فروشی لنیز بساز').art.title), 'عنوان فرش فروشی');
const fx = (code, lang) => F.fix(code, lang);
let y = fx('funtion f(a) {\n  if (a > 1 {\n    consle.log("retrun (")\n  }\n', 'js'); ok(!y.warnings.length && y.code.includes('"retrun ("') && /if \(a > 1\) \{/.test(y.code), 'رفع خطای JS', y.code + y.warnings);
y = fx('def f(x)\n    if x > 1  # یادداشت\n        print "a"\n    return flase\n'); ok(y.lang === 'py' && /def f\(x\):/.test(y.code) && /if x > 1:  #/.test(y.code) && /print\("a"\)/.test(y.code) && /False/.test(y.code), 'رفع خطای پایتون', y.code);
y = fx('.a {\n  color: red\n  margin: 0\n', 'css'); ok(/red;/.test(y.code) && /\}/.test(y.code), 'رفع خطای CSS', y.code);
y = fx('<div><span>x</div>', 'html'); ok(y.code.includes('<span>x</span></div>'), 'رفع خطای HTML', y.code);
ok(fx('<body><script>consle.log(1</script></body>', 'html').code.includes('console.log(1)'), 'رفع خطای اسکریپت داخل HTML');
ok(fx('const a = { b: [1, 2] };\n', 'js').code === 'const a = { b: [1, 2] };\n', 'کد سالم دست نمی‌خورد');
for (const p of P.all) for (const file of p.files) if (file.lang === 'js' && fx(file.code, 'js').code !== file.code) ok(false, 'قالب سالم ' + p.id + '/' + file.name);
require('fs').writeFileSync('/tmp/proj.json', JSON.stringify(P.all));
process.exit(f ? 1 : 0);
