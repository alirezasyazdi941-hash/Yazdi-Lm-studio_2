const assert = require('assert'), C = require('./logic-cond.js'), E = require('./evidence.js');
const R = 'اگر علی بیاید رضا می‌رود. اگر رضا برود سارا می‌ماند. ';
assert.equal(C.solve(R + 'سارا نماند. آیا علی آمد؟').text, 'نه.');
assert.equal(C.solve(R + 'علی آمد. آیا سارا ماند؟').text, 'بله.');
assert(C.solve(R + 'رضا رفت. آیا علی آمد؟').text.includes('نمی‌شود'));
assert(C.solve(R + 'علی آمد. سارا نماند. آیا رضا رفت؟').text.includes('تناقض'));
assert.equal(E.ocrFix('كتاب ها مي شود'), 'کتاب\u200cها می\u200cشود');
console.log('ok');
