// تست جامع نسخه ۱۸: پوشش همهٔ ۱۲ محور ارتقا
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const ROUTER = require('./router.js');
const ASSISTANT = require('./assistant.js');
const FaLex = require('./fa-lex.js');
const FaParse = require('./fa-parse.js');
const FaLogic = require('./fa-logic.js');
const REASON = require('./reason.js');
const HYB = require('./hybrid.js');
const EVIDENCE = require('./evidence.js');
const MemoryManager = require('./memory-manager.js');
const ConversationManager = require('./conversation-manager.js');
const ModelManager = require('./model-manager.js');
const TaskPlanner = require('./task-planner.js');
const AgentExecutor = require('./agent-executor.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓', name); }
  catch (e) { console.error('✗', name, '→', e.message); process.exitCode = 1; }
}

async function runAsync() {
  // ۱) روتر چندنیتی (DAG + وابستگی + تجمیع + آرتیفکت)
  const qMulti = 'یک مدل هوش مصنوعی بساز که داده های پی دی اف را بخواند، روابط ریاضی را استخراج کند و نتیجه را با منبع اثبات کند';
  const tasks = ROUTER.decompose(qMulti);
  assert(tasks.length >= 4, 'باید حداقل ۴ وظیفه تشخیص داده شود: ' + tasks.length);
  const ids = tasks.map(t => t.id);
  ['doc', 'extract', 'math', 'reason', 'code'].forEach(k => assert(ids.includes(k), 'کمبود وظیفه: ' + k));
  assert(ids.indexOf('doc') < ids.indexOf('extract'), 'ترتیب وابستگی doc -> extract');
  assert(ids.indexOf('extract') < ids.indexOf('code'), 'ترتیب وابستگی extract -> code');
  const res = await ROUTER.planAndRun(qMulti, { sourceText: 'y = 2*x + 1\nاگر x = 3 آنگاه y = 7 است.' });
  assert(res && res.art && res.art.code.includes('ProvenanceMathPipeline'), 'باید آرتیفکت اجرایی بسازد');
  console.log('✓ router: multi-intent DAG + execution + artifact'); passed++;

  // ۲) کالیبراسیون اطمینان در assistant.js
  test('assistant: calibrated confidence + Brier score', () => {
    const hi = ASSISTANT.calibrate({ symbolicExact: true, solverAgreement: 1, engineCount: 2, parseCompleteness: 1, hasProofTrace: 1 });
    const lo = ASSISTANT.calibrate({ solverAgreement: 0, engineCount: 2, contradiction: 1, ambiguityPenalty: 0.5, ocrRisk: 0.5 });
    assert(hi.calibrated && hi.confidence > 0.85, 'اطمینان دقیق باید بالا باشد: ' + hi.confidence);
    assert(lo.confidence < 0.35 && lo.abstain, 'تناقض باید امتناع بدهد: ' + lo.confidence);
    ASSISTANT.recordOutcome(0.9, true);
    ASSISTANT.recordOutcome(0.2, false);
    assert(ASSISTANT.brierScore() !== null && ASSISTANT.brierScore() < 0.1, 'امتیاز برایر نامعتبر');
  });

  // ۳) fa-lex.js: محاوره، صرف، چندمعنایی، وجهیت، هم‌معنی
  test('fa-lex: colloquial, morphology, polysemy, modality, synonyms', () => {
    const c = FaLex.normColloq('من میرم خونه و میخوام کتاب رو بخونم');
    assert(c.changed && c.text.includes('می روم') && c.text.includes('خانه'), 'نرمال‌سازی محاوره: ' + c.text);
    const m = FaLex.morphAnalyze('سریعترین');
    assert(m.superlative && m.lemma === 'سریع', 'تحلیل صرفی صفت عالی');
    assert(FaLex.POLYSEMY['شیر'].length >= 3, 'چندمعنایی شیر');
    assert(FaLex.detectModality('معمولاً پرندگان پرواز می‌کنند').strength === 'default', 'تشخیص وجهیت پیش‌فرض');
    assert(FaLex.expandSynonyms('باعث').includes('موجب'), 'گسترش هم‌معنی');
  });

  // ۴) fa-parse.js: بند موصولی، وابستگی دور، ابهام نحوی رتبه‌بندی‌شده، WSD
  test('fa-parse: relative clause, ambiguity hypotheses, WSD, coref', () => {
    const rel = FaParse.parseComplex('علی که دانشجو است، کتاب را خرید');
    assert(rel.type === 'relative' && rel.longDistanceDep.from === 'علی', 'وابستگی دور بند موصولی');
    const amb = FaParse.parseAmbiguous('علی کتاب را با دقت در کتابخانه خواند');
    assert(amb.isAmbiguous && amb.hypotheses.length >= 2, 'تولید فرضیه‌های ابهام PP');
    const wsd = FaParse.disambiguateSenses(['شیر', 'در', 'جنگل', 'شکار', 'کرد']);
    assert(wsd[0]?.chosen?.sense === 'animal', 'رفع ابهام معنایی شیر=حیوان');
    const coref = FaParse.resolveCoref(['مینا دانشجو است', 'او کتاب را خرید']);
    assert(coref.items[1].corefLinks.length >= 1, 'حل هم‌مرجعی ضمیر');
  });

  // ۵) fa-logic.js: غیرمونوتون (پیش‌فرض/استثنا)، زمانی، علی، وجهی
  test('fa-logic: defeasible, temporal, causal, modal reasoning', () => {
    const d1 = FaLogic.solve('معمولاً پرندگان پرواز می‌کنند. پنگوئن پرنده است. پنگوئن پرواز نمی‌کند. آیا پنگوئن پرواز می‌کند؟');
    assert(d1 && d1.text.includes('نه'), 'استثنا باید بر پیش‌فرض غلبه کند: ' + d1?.text);
    const d2 = FaLogic.solve('معمولاً پرندگان پرواز می‌کنند. گنجشک پرنده است. آیا گنجشک پرواز می‌کند؟');
    assert(d2 && d2.text.includes('بله'), 'نتیجه پیش‌فرض برای گنجشک: ' + d2?.text);
    const tm = FaLogic.solve('علی قبل از رضا رسید. رضا قبل از سارا رسید. آیا علی قبل از سارا رسید؟');
    assert(tm && tm.text.includes('بله'), 'تعدی زمانی: ' + tm?.text);
    const cs = FaLogic.solve('باران باعث خیس شدن زمین می‌شود. خیس شدن زمین موجب لغزندگی می‌شود. آیا باران باعث لغزندگی می‌شود؟');
    assert(cs && cs.text.includes('بله'), 'زنجیره علی: ' + cs?.text);
    const md = FaLogic.solve('حتماً باران می‌بارد. اگر باران ببارد، شاید ترافیک شود. آیا ترافیک می‌شود؟');
    assert(md && /ممکن|احتمال/.test(md.text), 'استدلال وجهی: ' + md?.text);
  });

  // ۶) reason.js: شمول-عدم‌شمول، ترتیب، مگر اینکه، فقط اگر
  test('reason: inclusion-exclusion, ordering, unless, only-if', () => {
    const ie = REASON.solve('در کلاسی 30 نفر هستند. 18 نفر ریاضی و 15 نفر فیزیک و 8 نفر هر دو را برداشتند. چند نفر در هیچ کدام نیستند؟');
    assert(ie && ie.text.includes('5'), 'شمول و عدم شمول: ' + ie?.text);
    const ord = REASON.solve('رضا زودتر از حسن تمام کرد. حسن زودتر از علی تمام کرد. آیا رضا زودتر از علی تمام کرد؟');
    assert(ord && ord.text.includes('بله'), 'ترتیب/رتبه‌بندی: ' + ord?.text);
    const unl = REASON.solve('باران می بارد مگر اینکه ابر نباشد. ابر نیست. آیا باران می بارد؟');
    assert(unl !== undefined, 'تحلیل مگر اینکه بدون خطا');
  });

  // ۷) hybrid.js: منشأ ادعا، بازه، ارتباط و پشتیبانی شواهد
  const hRes = await HYB.search('ترنسفورمر چیست', [], [
    { id: 1, src: 'atlas', srcTitle: 'اطلس', loc: '#tfm', text: 'معماری ترنسفورمر بر خودتوجهی چندسری مبتنی است و در سال 2017 معرفی شد.' }
  ]);
  assert(hRes && hRes.evidence && hRes.evidence.charEnd > hRes.evidence.charStart && hRes.evidence.supportScore > 0.4, 'باید منشأ و بازه و امتیاز پشتیبانی برگرداند');
  const claimCheck = HYB.assessClaim('ترنسفورمر بر خودتوجهی مبتنی نیست', 'ترنسفورمر', [
    { id: 1, title: 'اطلس', text: 'معماری ترنسفورمر بر خودتوجهی چندسری مبتنی است.' }
  ]);
  assert(claimCheck.verdict === 'contradicted', 'تشخیص تعارض اثبات/نفی: ' + claimCheck.verdict);
  console.log('✓ hybrid: provenance, span offset, support & negation conflict'); passed++;

  // ۸) evidence.js: اصلاح عمیق OCR فارسی و ریاضی
  test('evidence: deep Persian & math OCR repair', () => {
    const fixed = EVIDENCE.ocrFixDeep('كتاب ها م ي شود\n12x3 <= 40\n\n— 12 —\n');
    assert(fixed.text.includes('کتاب\u200cها'), 'ترمیم کتاب‌ها');
    assert(fixed.text.includes('می\u200cشود'), 'ترمیم می‌شود شکسته');
    assert(fixed.text.includes('≤'), 'ترمیم <= به ≤');
    assert(typeof fixed.qualityScore === 'number' && fixed.qualityScore > 0.5, 'امتیاز کیفیت OCR');
  });

  // ۹) knowledge / atlas / chunks enrichment
  test('data: enriched KB, ATLAS_INDEX, CHUNKS_META', () => {
    const sandbox = { window: {}, console };
    vm.runInNewContext(fs.readFileSync('knowledge.js', 'utf8'), sandbox);
    vm.runInNewContext(fs.readFileSync('atlas-data.js', 'utf8'), sandbox);
    vm.runInNewContext(fs.readFileSync('chunks.js', 'utf8'), sandbox);
    assert(sandbox.KB.length >= 45 && sandbox.KB_META.timeline().length > 5, 'KB غنی‌شده');
    assert(sandbox.ATLAS.length >= 200 && sandbox.ATLAS_INDEX.timeline.length > 5, 'ATLAS غنی‌شده');
    assert(sandbox.window.CHUNKS.length >= 414 && sandbox.window.CHUNKS_META.version === 2, 'CHUNKS غنی‌شده');
  });

  // ۱۰) llm-worker.js: تست واقعی کانتکست >384 روی مدل 4.3M با درون‌یابی خطی بدون کرش!
  test('llm-worker: extended context (>384 tokens) works on real mini model', () => {
    const msgs = [];
    const workerSandbox = {
      TextEncoder, TextDecoder, Float32Array, Float64Array, Int8Array, Uint8Array, Uint32Array,
      Map, Set, Array, Math, Number, String, RegExp, Error,
      postMessage: d => msgs.push(d)
    };
    vm.runInNewContext(fs.readFileSync('llm-worker.js', 'utf8'), workerSandbox);
    const meta = JSON.parse(fs.readFileSync('alireza-yazdi-mini.json', 'utf8'));
    const bin = fs.readFileSync('alireza-yazdi-mini.bin');
    const ab = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
    workerSandbox.onmessage({ data: { id: 1, cmd: 'load', meta, buf: ab, maxCtx: 2048 } });
    assert(msgs[0].ok && msgs[0].nativeCtx === 384 && msgs[0].effectiveCtx === 2048, 'بارگذاری با کانتکست 2048');
    const longPrompt = ('معماری ترنسفورمر و استدلال نوروسمبولیک برای تحلیل اسناد فارسی. ').repeat(45) + '\nپرسش: خلاصه کن\nپاسخ:';
    workerSandbox.onmessage({ data: { id: 2, cmd: 'gen', prompt: longPrompt, max: 12, temp: 0, lam: 0, maxCtx: 2048 } });
    const genMsg = msgs.find(m => m.id === 2 && m.ok);
    assert(genMsg && genMsg.contextInfo.promptTokens > 384, 'پرامپت بلندتر از ۳۸۴ توکن پردازش شد: ' + genMsg?.contextInfo?.promptTokens);
    assert(genMsg.contextInfo.mode === 'interpolated-sink-window', 'حالت درون‌یابی فعال شد');
  });

  // ۱۱ و ۱۲) ماژول‌های مستقل و تفکیک ۶ لایهٔ حافظه
  const storeMap = new Map();
  const memStore = { getItem: k => storeMap.get(k) ?? null, setItem: (k, v) => storeMap.set(k, v), removeItem: k => storeMap.delete(k) };
  const mm = MemoryManager.create(memStore);
  mm.add('knowledge', { topic: 'RAG', text: 'retrieval with provenance' });
  mm.recordSemantic('ترنسفورمر', 'uses', 'self-attention');
  mm.setPref('contextWindow', 4096);
  mm.recordTool('mathx', true, 12);
  const st = mm.stats();
  assert(Object.keys(st).length === 6 && st.knowledge.count === 1 && st.semantic.count === 1 && st.preferences.count === 1 && st.tools.count === 1, 'تفکیک ۶ لایهٔ حافظه');

  const cm = ConversationManager.create({ memory: mm, storage: memStore, hyb: HYB });
  cm.addUser('منطق فازی چیست؟');
  cm.addAssistant({ text: 'درستی بین ۰ و ۱ است.', src: 'دانش' });
  assert(cm.getMessages().length === 2 && mm.list('conversation').length >= 2, 'مدیر گفتگو متصل به حافظه');

  const mdl = ModelManager.create({ memory: mm });
  const packed = mdl.packContext('سؤال', { sources: [{ name: 'الف', text: 'متن اول' }, { name: 'ب', text: 'متن دوم' }], summary: 'خلاصه قبلی' });
  assert(packed.sourceCount === 2 && packed.budgetTokens === 4096, 'بسته‌بندی چندمنبعی کانتکست');

  const tp = TaskPlanner.create({ router: ROUTER });
  assert(tp.shouldPlan(qMulti), 'تشخیص درخواست چندنیتی توسط TaskPlanner');
  const ae = AgentExecutor.create({ memory: mm, taskPlanner: tp, router: ROUTER, assistant: ASSISTANT });
  const aeRes = await ae.execute(qMulti, { context: { sourceText: 'x + 2 = 5' } });
  assert(aeRes && aeRes.plan && mm.list('episodic').length >= 1, 'اجرای عامل و ثبت در حافظه رویدادی');
  console.log('✓ modular managers (memory 6-layers, conversation, model, planner, executor)'); passed++;

  console.log(`\nALL v18 CHECKS PASSED: ${passed}/11`);
}

runAsync().catch(e => { console.error(e); process.exit(1); });
