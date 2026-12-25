# Alireza Yazdi LM

## نسخه ۲۰
- کتابخانه‌ی چندکتابی: کتاب‌ها · کتاب ۲ · حذف کتاب ۲
- ترجمه‌ی کامل سند (doc-translate.js): ترجمه کامل · ادامه ترجمه · توقف ترجمه · ترجمه صفحه ۳ · دانلود ترجمه · ایمیل ترجمه: …
- سهمیه‌ی MyMemory: روزی ۵٬۰۰۰ نویسه، با ایمیل ۵۰٬۰۰۰. اگر «مدل بزرگ» تنظیم شده باشد، ترجمه با آن انجام می‌شود.

Persian chat assistant by Alireza Pourhossein Yazdi. Flat, static, runs fully in the browser.

- Neuro-symbolic logic (`neurosym.js`): a small neural word tagger turns Persian sentences into facts and rules; a forward-chaining engine (modus ponens / tollens, negation, contradiction, open world) answers with a proof. The tagger is trained on synthetic sentences only, separately from the language model; check the shown parse for free-form wording
- Rule-based math and comparison logic, teachable memory, formula tools with acceptance tests
- Knowledge extracted from THE AI ATLAS v3 (190 entries, `atlas-data.js`)
- Template-based interactive story mode
- In-browser inference for Yazdi LM (`llm-worker.js`, int8 + byte-level BPE)
- Bundled model `alireza-yazdi-mini`: 4.3M params, 4 layers, trained from scratch on atlas Q&A + chat pairs.
  On 60 sampled atlas questions in a phrasing held out of training: 58/60 without a source, 60/60 with the source in the prompt
  (greedy decoding, match = character similarity > 0.8). The facts themselves were in the training set;
  this measures robustness to phrasing, not general knowledge.

Run: GitHub Pages, all files in the repo root (no build, no server). Installable PWA, works offline after the first load.
After editing any app file, bump `VERSION` in `sw.js`.

Tests (Node.js): `node test.js` for the core suite, all suites: `for f in test*.js; do node "$f"; done`

## Hybrid layer (Dec 2026)
- `hybrid.js`: Persian normalizer (آ/ا, می‌شود variants), BM25 + trigram retrieval with fuzzy membership, learnable weight vector (👍/👎), taught synonyms/antonyms, conversation-topic follow-ups, export of taught memory as training data.
- `llm-worker.js`: memory-augmented decoding (mixture of model and retrieved-passage copy distribution).
- Research notes, decisions and results: `RESEARCH.md`. Reproduce: `node eval-retrieval.js`, `node eval-decoding.js 40`, `node test-hybrid.js`.

## Learning from text
`learn.js` turns pasted text into concepts, scales, Q/A pairs or notes; `editor.js` adds add/edit/delete in settings. Test: `node test-learn.js`
`reason.js`: and / or, proof by cases, truth-teller and liar puzzles. Test: `node test-reason.js`
`mathx.js`: exact discrete math and linear algebra. `sources.js` / `sources-ui.js`: user sources (text, PDF, JSON) answered by quotation; `math-notes.json` is a starter note. Test: `node test-sources.js`
Parser: `fa-lex.js` (normalize, verbs), `fa-parse.js` (roles), `fa-logic.js` (first-order logic and proof). Chat: `تجزیه: …`, `منطق: …`. Rule-based. Test: `node test-parser.js`

## Attachments
`attach.js`: images, camera, files and video/audio. Text inside images is read on the device with Tesseract.js (fas+eng, downloaded from jsDelivr on first use). Describing a picture needs an OpenAI-compatible vision model (settings checkbox). Video/audio are played, not analysed.

## Book reading (scanned PDF)
`book.js`: attach a PDF in chat. Scanned pages are read on the device with Tesseract (fas+eng) and kept in IndexedDB; answers quote the page and show its image. Reading is resumable. OCR garbles formulas, so check the page image. Do not commit copyrighted books to the repo. Test: `node test-book.js`

## Exam questions
`exam.js`: paste 4-option questions (optional line `پاسخ: n`) for answers with evidence, abstention and a konkur score. Test: `node test-exam.js`

## Manager model and lab
`router.js`: tiny on-device classifier that maps free phrasing to math tools. `lab.js`: `ویکی: موضوع` adds Persian Wikipedia intros (CC BY-SA) to sources; `ساخت داده 2` downloads a math JSONL. Test: `node test-router.js`

## Semantic retrieval (v5)
`semantic.js`: noise cleaning, short overlapping passages, BM25+ with typo and synonym expansion, definition/example intent, proximity, de-duplication, sentence extraction. Used by `sources.js` and `book.js`. Test: `node test-semantic.js`

## Assistant (v6)
`assistant.js` routes exact math, logic commands, and arguments. Arguments are solved by `logic-*.js`, `reason.js` and `fa-logic.js`; disagreeing verdicts are reported, not guessed. Tests: `node test-logic.js`, `node test-assistant.js`

## v7
`fa-token.js`: readable Persian tokens (role, stem, tense, negation), colloquial spelling; used by `logic-lex.js`. Chat: `توکن: …`. Test: `node test-token.js`

## Web assistant (v8)
`web.js`: `وب: …` searches Wikipedia, `بخوان: URL` reads a page (direct, else r.jina.ai after consent), `استنتاج: …` proves yes/no from page sentences the parser fully understands. Page text is data only. Test: `node test-web.js`

## Grammar and tokenizer assistants (v9)
`grammar.js` (`دستور:` `ویرایش:`), `tokenizer.js` (`توکن:` `پاکسازی:`, PDF cleanup used by retrieval). Test: `node test-grammar.js`

## Coding assistant and canvas (v10)
`coder.js` + `coder-site.js` (site generator) + `coder-lib.js` (algorithms), `canvas.js` (sandboxed preview, edit, copy, download). Fixes `وب:` load-order crash. Test: `node test-coder.js`

## v11
`coder-projects.js` (WebGL, Vite, Angular, Python, CSS, JS, WebAssembly), `coder-fix.js` (safe syntax fixes), canvas with per-file typing, error capture, zip. Test: `node test-coder.js`

## Assistant tree
`agents.js`: nested assistants with synonyms, negation and live tests. Chat: `دستیارها`, `مسیر: …`, `آزمایش دستیارها`. Test: `node test-agents.js`

## Chat layer
`app.js` only wires modules. `chat-controller.js` runs one message through the ordered steps in `chat-steps.js` (first non-null answer wins). `chat-intents.js` handles greetings; `chat-view.js` draws messages; `chat-book.js`, `chat-files.js`, `chat-chips.js`, `chat-settings.js` cover the rest. To add a capability, write a step returning `{ reply, finish: 'agent' }` or `null` and place it in the list at the end of `chat-steps.js`. Test: `node test-chat.js`

## Brain and experts
`brain-intent.js` turns a message into language + flags. `brain.js` asks every expert for a bid, runs only the strong ones (and their sub-experts) and keeps the best answer. Experts: `expert-core.js` (help, math, logic), `expert-lang.js` (dictionary, spelling, grammar rules, English checker). Register new ones in `brain-setup.js`. Knowledge packs (`lex-fa-en.json`, `lang-fa.json`, `lang-en.json`) load only when needed; keep each under 200 KB. Anything no expert claims goes to the previous chain in `chat-steps.js`. Test: `node test-brain.js`
