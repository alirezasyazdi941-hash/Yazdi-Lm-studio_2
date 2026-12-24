// node test-book.js
const B = require('./book.js'); let f = 0;
const ok = (c, m) => { f += !c; console.log(c ? '✓' : '✗', m); };
const pages = [{ n: 1, text: 'درخت\nتعریف: گراف همبند بدون دور را درخت می‌نامند.' }, { n: 2, text: 'رابطه بازگشتی\nمثال: جواب رابطه همگن وابسته را بیابید.' }, { n: 3, text: 'ماشین حالت متناهی و زبان‌ها' }];
ok(B.search(pages, 'تعریف درخت چیست؟')[0]?.n === 1, 'تعریف درخت');
ok(B.search(pages, 'رابطه بازگشتی همگن')[0]?.n === 2, 'رابطه بازگشتی');
ok(!B.search(pages, 'پایتخت فرانسه کجاست').length, 'خارج از کتاب');
ok(B.snippet(pages[0].text, 'تعریف درخت').startsWith('تعریف'), 'برش از تعریف');
process.exit(f ? 1 : 0);

// پرسش تعریف نباید صفحه‌ی تمرین را بیاورد
{
  const B = require('./book.js'), ex = { n: 93, text: 'الف) نشان دهید R یک رابطه هم‌ارزی روی A است.\nب) رده‌های هم‌ارزی را تعیین کنید.' },
    def = { n: 80, text: 'مقدمه فصل\nتعریف ۳: رابطه R را رابطه هم‌ارزی می‌نامیم هرگاه بازتابی، متقارن و تعدی باشد.\nمثال' };
  const q = 'تعریف رابطه هم ارزی چیست ؟', h = B.search([ex, def], q), ok = h.length === 1 && h[0].n === 80 && B.snippet(h[0].text, q).startsWith('تعریف') && !B.search([ex], q).length;
  console.log(ok ? '✓' : '✗', 'تعریف به جای تمرین'); if (!ok) process.exit(1);
}
