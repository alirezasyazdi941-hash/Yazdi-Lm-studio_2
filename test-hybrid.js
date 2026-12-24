// node test-hybrid.js
global.window = global; require('./chunks.js'); const H = require('./hybrid.js'); let f = 0;
const ok = (c, m) => { if (!c) { f++; console.log('✗', m); } else console.log('✓', m); };
ok(new Set(['می شود', 'می‌شود', 'میشود'].map(H.norm)).size === 1, 'یکسان‌سازی «می‌شود»');
ok(H.norm('آموزش') === H.norm('اموزش'), 'آ = ا');
H.concept('متضاد: شب = روز، درست = غلط');
ok(/روز/.test(H.concept('متضاد شب چیست؟').text) && /شب/.test(H.concept('مخالف روز').text), 'متضاد دوطرفه');
ok(H.follow('متضادش چیست؟', [{ me: 1, text: 'شب چیست؟' }]) === 'متضاد شب چیست؟', 'حافظه گفتگو');
ok(H.trainData([{ q: 'آموزش', a: 'x' }]).split('\n').length >= 3, 'خروجی داده آموزشی');
// (در انتها)
(async () => { const r = await H.search('بهینه سازی ازدحام ذرات', [], CHUNKS); ok(r && r.src === 'درسنامه', 'بازیابی درسنامه');
  ok(!(await H.search('قیمت دلار در مریخ', [], CHUNKS)), 'رد کردن پرسش خارج از دانش'); process.exit(f ? 1 : 0); })();
// انتقال تضاد از راه هم‌معنی‌ها
{ H.concept('متضاد: سرد = گرم'); H.concept('هم معنی: گرم = داغ'); H.concept('هم معنی: خنک = سرد');
  const t = H.concept('متضاد خنک چیست؟').text; ok(/گرم/.test(t) && /داغ/.test(t), 'انتقال تضاد: خنک ← سرد ↔ گرم ≈ داغ');
  ok(/نمی‌شود/.test(H.concept('هم معنی: سرد = گرم').text), 'رد هم‌معنی کردن دو متضاد'); }
