// node test-learn.js
global.window = global; require('./neurosym.js'); const H = require('./hybrid.js'), make = require('./learn.js');
const bot = { memory: { taught: [] } }, L = make({ H, bot, saveBot() {} }); let f = 0;
const ok = (c, m) => { f += !c; console.log(c ? '✓' : '✗', m); };
const r = L.chat('یاد بگیر: گرم متضاد سرد است. سرد هم‌معنی خنک است. داغ با گرم هم معنی است.\nجوشان از گرم گرم‌تر است. سقراط انسان است. انسان فانی است. پایتخت ایران = تهران');
console.log(r.text);
ok(/خنک/.test(H.concept('متضاد داغ چیست؟').text), 'تضاد از متن');
ok(L.list().length === 7, 'فهرست ' + L.list().length);
ok(/بله/.test(L.infer('آیا سقراط فانی است؟')?.text), 'استنتاج از یادداشت‌ها');
ok(/انسان/.test(H.describe('سقراط چیست؟', bot.memory.taught)?.text), 'توصیف');
const find = s => L.list().find(x => x.line.includes(s));
ok(L.edit(find('پایتخت'), 'پایتخت ایران = شهر تهران').ok && find('شهر تهران'), 'ویرایش');
ok(!L.edit(find('جوشان'), 'چیست؟').ok && !!find('جوشان'), 'ویرایش نامعتبر برمی‌گردد');
for (const s of ['متضاد', 'هم معنی', 'جوشان', 'سقراط']) L.remove(find(s));
ok(!find('متضاد') && !find('جوشان') && !find('سقراط'), 'حذف');
process.exit(f ? 1 : 0);
