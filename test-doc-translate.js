// node test-doc-translate.js
const assert = require('assert'), D = require('./doc-translate.js'), T = require('./translator.js');
for (const q of ['ترجمه کامل', 'ترجمه کن', 'ترجمه کامل کن', 'ترجمه کتاب ۲', 'این مقاله را ترجمه کن', 'پایان نامه را به فارسی ترجمه کن', 'ترجمه کامل به انگلیسی']) assert.strictEqual(D.parse(q)?.cmd, 'start', q);
assert.strictEqual(D.parse('ترجمه کتاب ۲').id, 2);
assert.strictEqual(D.parse('ترجمه کامل به انگلیسی').to, 'en');
for (const q of ['ترجمه کن: من رفتم', 'سلام به انگلیسی', 'من رفتم را ترجمه کن', 'ترجمه به فرانسوی: سلام']) assert.strictEqual(D.parse(q), null, q);
assert.strictEqual(T.parse('ترجمه کامل'), null);
assert.deepStrictEqual(D.paragraphs('1. Introduction\nThis paper studies the transla-\ntion of long documents and shows that joining\nwrapped lines keeps each sentence whole.\nSecond paragraph starts here and is long enough to count.'),
  ['1. Introduction', 'This paper studies the translation of long documents and shows that joining wrapped lines keeps each sentence whole.', 'Second paragraph starts here and is long enough to count.']);
(async () => {
  const job = { name: 'a', from: 'en', to: 'fa', total: 1, done: {} }, text = 'First sentence is here.\n\nSecond sentence is here.\n\n[1] Smith, J. Paper. 2020.';
  let n = 0; const one = async c => { if (++n === 2) throw Error('net'); return 'ت:' + c; };
  await assert.rejects(D.page(job, 1, text, one, async () => {}, () => false));
  assert.strictEqual(job.done[1].rows.length, 1);
  await D.page(job, 1, text, one, async () => {}, () => false); // ادامه از پاراگراف دوم
  assert.strictEqual(n, 3); assert.ok(job.done[1].full); assert.strictEqual(job.done[1].rows[2][0], job.done[1].rows[2][1]);
  assert.match(D.html(job, true), /dir="rtl"/);
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ responseStatus: 200, responseData: { translatedText: 'Coucou.' }, matches: [{ 'created-by': 'MT!', translation: 'Bonjour mon ami' }] }) });
  assert.strictEqual(await T.one('x', 'fa', 'fr'), 'Bonjour mon ami');
  global.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) });
  await assert.rejects(T.one('x', 'en', 'fa'), e => e.quota);
  console.log('✓ ترجمه‌ی سند');
})();
