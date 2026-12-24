/* ارکستراتور رابط کاربری متصل به ماژول‌های مستقل:
   MemoryManager · ConversationManager · ModelManager · TaskPlanner · AgentExecutor */
(() => {
  const $ = id => document.getElementById(id);
  const ls = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('aylm.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('aylm.' + k, JSON.stringify(v)); } catch {} }
  };

  // ۱) مدیر حافظه ۶ لایه‌ای (مکالمه، دانشی، رویدادی، معنایی، ترجیحات، ابزارها)
  Object.values(MemoryManager.LAYERS).forEach(l => l.limit *= 10);
  const memoryManager = MemoryManager.create(localStorage);

  // همگام‌سازی ترجیحات اولیه از کلیدهای قدیمی به لایه preferences
  if (memoryManager.getPref('apiCfg') == null && ls.get('cfg', null)) memoryManager.setPref('apiCfg', ls.get('cfg', {}));
  if (memoryManager.getPref('lam') == null) memoryManager.setPref('lam', ls.get('lam', 0.8));
  if (memoryManager.getPref('onlyLocal') == null) memoryManager.setPref('onlyLocal', ls.get('only', false));
  if (memoryManager.getPref('contextWindow') == null) memoryManager.setPref('contextWindow', 2048);

  // ۲) مدیر مدل (مدل محلی با کانتکست >384، IndexedDB، بسته‌بندی چندمنبعی و مدل بزرگ)
  const modelManager = ModelManager.create({
    memory: memoryManager,
    onStateChange: st => {
      $('mode').textContent = st.modeText + ' · نسخه ۱۸';
      $('mstat').textContent = st.modelLabel;
    }
  });

  // ۳) مدیر گفتگو (تاریخچه، هم‌مرجعی و خلاصه چرخشی)
  const conversationManager = ConversationManager.create({
    memory: memoryManager,
    storage: localStorage,
    hyb: HYB
  });

  // ۴) برنامه‌ریز وظیفه چندنیتی (DAG + وابستگی‌ها)
  const taskPlanner = TaskPlanner.create({ router: ROUTER, planner: PLANNER });

  // ۵) اجراکننده عامل (اجرای وظایف، ثبت رویداد/ابزار و کالیبراسیون اطمینان)
  const agentExecutor = AgentExecutor.create({
    memory: memoryManager,
    taskPlanner,
    router: ROUTER,
    assistant: ASSISTANT
  });

  // لایهٔ سازگار با موتور داخلی و آموزش دستی
  const bot = AYLM.create(KB, {
    load: () => ls.get('mem', null),
    save: v => {
      ls.set('mem', v);
      if (Array.isArray(v?.taught)) memoryManager.recordEvent('knowledge_saved', { count: v.taught.length });
    }
  });
  const syncKnowledge = () => memoryManager.importAll({ knowledge: bot.memory.taught || [] });
  const learner = FaLearn({ H: HYB, bot, saveBot: () => { ls.set('mem', bot.memory); syncKnowledge(); } });
  syncKnowledge();
  let busy = false;

  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

  function formatConfidenceTag(m) {
    if (!m.calibration && typeof m.confidence !== 'number') return '';
    const pct = m.calibration?.percent ?? Math.round(m.confidence * 100);
    const lbl = m.calibration?.label ? ` · ${m.calibration.label}` : '';
    return ` · اطمینان ${pct}٪${lbl}`;
  }

  function bubble(m) {
    const d = document.createElement('div');
    d.className = 'msg ' + (m.me ? 'me' : 'ai rim');
    const blocks = m.me ? [] : [...String(m.text || '').matchAll(/```(\w*)\n([\s\S]*?)```/g)];
    const shown = blocks.length ? String(m.text || '').replace(/```\w*\n[\s\S]*?```/g, '⟨کد در کنواس⟩') : String(m.text || '');
    const detailsBody = (m.steps || []).map(x => '<li>' + esc(x) + '</li>').join('');
    const confStr = m.me ? '' : esc(formatConfidenceTag(m));
    d.innerHTML = '<div class="txt">' + md(shown) + '</div>' + (m.steps?.length || m.calibration
      ? `<details><summary>استدلال · <span class="tag">${esc(m.src || 'دستیار')}</span>${confStr}</summary><ol>${detailsBody}</ol></details>`
      : '');
    if (m.att) {
      const box = document.createElement('div'); box.className = 'atts';
      for (const x of m.att) {
        let el;
        if (x.url && x.kind !== 'image') { el = document.createElement(x.kind); el.controls = true; el.src = x.url; el.playsInline = true; }
        else if (x.thumb) { el = new Image(); el.src = x.thumb; el.alt = x.name; }
        else { el = document.createElement('span'); el.textContent = '📎 ' + x.name; }
        box.appendChild(el);
      }
      d.prepend(box);
    }
    if (m.fb) {
      for (const [t, good] of [['👍', true], ['👎', false]]) {
        const b = document.createElement('button');
        b.textContent = t;
        b.onclick = () => {
          HYB.feedback(m.fb, good);
          if (typeof m.confidence === 'number') ASSISTANT.recordOutcome(m.confidence, good);
          memoryManager.recordEvent('feedback', { good, src: m.src, confidence: m.confidence });
          d.querySelectorAll('button').forEach(x => x.disabled = true);
        };
        d.appendChild(b);
      }
    }
    if (!m.me) {
      const acts = document.createElement('div'); acts.className = 'acts';
      const add = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => fn(b); acts.appendChild(b); };
      if (m.art) add('📄 باز کردن در کنواس', () => CANVAS.open(m.art));
      blocks.forEach(x => add('📄 کد', () => CANVAS.open({ title: 'کد', lang: x[1] === 'python' ? 'py' : x[1] || 'js', code: x[2] })));
      if (shown.length > 700) {
        const t = d.querySelector('.txt'); t.classList.add('fold');
        add('بیشتر ▾', b => { b.textContent = t.classList.toggle('fold') ? 'بیشتر ▾' : 'کمتر ▴'; });
        add('📖 خواندن', () => CANVAS.open({ title: 'متن', lang: 'text', code: m.text }));
      }
      if (acts.children.length) d.appendChild(acts);
    }
    for (const l of m.links || []) {
      if (!/^https?:\/\//.test(l.url)) continue;
      const a = document.createElement('a'); a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = '🔗 ' + l.title; a.style.cssText = 'display:block;margin-top:8px;color:inherit';
      d.appendChild(a);
    }
    for (const n of m.pages || []) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = '📄 صفحه ' + n.toLocaleString('fa');
      b.onclick = async () => {
        b.disabled = true;
        try {
          const i = new Image(); i.src = await BOOK.image(n); i.alt = 'صفحه ' + n;
          i.style.cssText = 'display:block;width:100%;margin-top:8px;border-radius:8px';
          d.style.maxWidth = '100%'; b.after(i);
        } catch (e) { b.disabled = false; alert(e.message); }
      };
      d.appendChild(b);
    }
    $('log').appendChild(d); $('log').scrollTop = 1e9;
    return d;
  }

  function render() {
    const msgs = conversationManager.getMessages();
    $('log').innerHTML = msgs.length ? '' : '<div class="hero"><b>سلام، چی حل کنیم؟</b>ریاضی، منطق، استدلال چندمرحله‌ای، اسناد و هرچه یادم بدهی</div>';
    msgs.forEach(bubble);
  }

  function updateMode() {
    const st = modelManager.getStatus();
    $('mode').textContent = st.modeText + ' · نسخه ۱۸';
    $('mstat').textContent = st.modelLabel;
  }

  function updateMemoryStats() {
    const el = $('memstats');
    if (!el) return;
    const st = memoryManager.stats();
    const brier = ASSISTANT.brierScore();
    el.textContent = Object.values(st).map(x => `${x.label}: ${x.count}`).join(' · ')
      + (brier !== null ? ` · Brier: ${brier}` : '');
  }

  /* واسطهٔ خواندن صفحه فقط با اجازهٔ کاربر */
  WEB.setup({
    allow: () => {
      if (ls.get('reader', false)) return true;
      const yes = confirm('این سایت اجازهٔ خواندن مستقیم نمی‌دهد.\nنشانی صفحه برای سرویس بیرونی r.jina.ai فرستاده شود تا متنش را برگرداند؟\nنشانی‌های خصوصی یا دارای رمز را نده. (در ⚙︎ می‌توانی لغو کنی)');
      if (yes) ls.set('reader', true);
      return yes;
    }
  });

  /* ---- کتاب ---- */
  function bookSay() {
    let el = null;
    return t => {
      if (!el || !el.isConnected) el = bubble({ text: t });
      else el.querySelector('.txt').textContent = t;
    };
  }
  async function fromBook(q) {
    await BOOK.ready;
    const hit = BOOK.answer(q);
    if (!hit) return null;
    const { hits, ...r } = hit;
    const st = modelManager.getStatus();
    if (st.hasRemote) {
      try {
        const budgetChars = Math.min(8000, modelManager.getContextBudget() * 3);
        const prompt = 'فقط بر پایه‌ی این صفحه‌های کتاب جواب بده، مرحله‌به‌مرحله توضیح بده و شماره‌ی صفحه را بگو. اگر جواب در آن‌ها نیست، صریح بگو.\n\n'
          + hits.map(h => 'صفحه ' + h.n + ':\n' + h.text.slice(0, Math.floor(budgetChars / Math.max(1, hits.length)))).join('\n\n')
          + '\n\nپرسش: ' + q;
        const payload = st.hasVision ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: await BOOK.image(hits[0].n) } }] : prompt;
        const big = await modelManager.generateRemote(payload, conversationManager.recentTurns(10));
        return { ...r, text: big.text, src: 'کتاب + ' + st.cfg.model };
      } catch (e) { r.steps.push('مدل بزرگ در دسترس نبود: ' + e.message); }
    }
    return r;
  }

  /* ---- پیام همراه پیوست ---- */
  const SOLVE = /حل|حساب|جواب|چند|محاسبه/;
  function solveText(q, text) {
    if (!q || SOLVE.test(q)) {
      const out = [];
      for (const line of text.split('\n').map(x => x.trim()).filter(x => /[0-9۰-۹]/.test(x)).slice(0, 12)) {
        let r = MATHX.solve(line);
        if (!r && /[0-9۰-۹)]\s*[-+*\/×÷^]\s*[(0-9۰-۹]/.test(line)) { const k = bot.answer(line); if (k.src === 'ریاضی') r = k; }
        if (r) out.push(line + '\n' + r.text);
      }
      if (out.length) return { text: out.join('\n\n'), src: 'ریاضی', steps: ['خواندن متن پیوست', 'محاسبه‌ی خط‌به‌خط'] };
    }
    if (/آیا/.test(text + q)) {
      const s = (text + ' ' + q).replace(/\n/g, ' ');
      const r = REASON.solve(s) || NEUROSYM.solve(s) || FaLogic.solve(s);
      if (r && !/نتیجه نمی/.test(r.text)) return r;
    }
    return null;
  }

  async function sendFiles(q) {
    busy = true; $('send').disabled = true;
    if (!conversationManager.getMessages().length) $('log').innerHTML = '';
    const items = ATTACH.take(), att = [], texts = [], images = [], notes = [];
    for (const it of items) {
      const a = { kind: it.kind, name: it.file.name };
      if (it.kind === 'image') try { a.thumb = await ATTACH.dataURL(it.file, 240, .7); } catch {}
      else if (it.kind !== 'file') a.url = it.url;
      att.push(a);
    }
    const { msg: u } = conversationManager.addUser(q || '(پیوست)', { att: att.map(({ url, ...x }) => x) });
    bubble({ ...u, att });
    const wait = bubble({ text: 'دارم می‌خوانم…' }), say = t => wait.querySelector('.txt').textContent = t;
    let r = null;
    const st = modelManager.getStatus();
    try {
      for (const it of items) {
        try {
          if (/\.pdf$/i.test(it.file.name)) {
            say('کتاب را باز می‌کنم…');
            await BOOK.ready; await BOOK.add(it.file, bookSay());
            notes.push('«' + it.file.name + '» را دارم صفحه‌به‌صفحه می‌خوانم و روی همین گوشی نگه می‌دارم. همین حالا هم می‌توانی از صفحه‌های خوانده‌شده بپرسی.\nدستورها: وضعیت کتاب · توقف کتاب · ادامه کتاب · صفحه ۱۲۰' + (q ? '\n\nسؤالت را بعد از خوانده‌شدن چند صفحه دوباره بفرست.' : ''));
          } else if (it.kind === 'image') {
            if (st.hasVision) images.push(await ATTACH.dataURL(it.file, 1600, .85));
            else {
              say('دارم متن تصویر را می‌خوانم… (بار اول کمی طول می‌کشد)');
              const ocrRes = ATTACH.ocrDetailed ? await ATTACH.ocrDetailed(it.file, p => say('خواندن متن تصویر: ' + p + '٪')) : { text: await ATTACH.ocr(it.file, p => say('خواندن متن تصویر: ' + p + '٪')), warnings: [], confidence: null };
              if (ocrRes.text) {
                texts.push({ name: it.file.name, text: ocrRes.text, image: 1, ocr: ocrRes });
                if (ocrRes.warnings?.length) notes.push('یادآوری OCR: ' + ocrRes.warnings.join(' '));
              } else notes.push('در «' + it.file.name + '» متنی پیدا نکردم.');
            }
          } else if (it.kind === 'file') {
            const t = await ATTACH.readFile(it.file);
            if (t) texts.push({ name: it.file.name, text: t }); else notes.push('«' + it.file.name + '» متنی نداشت.');
          } else notes.push('«' + it.file.name + '» را می‌توانی همین‌جا پخش کنی، ولی هنوز محتوای ویدیو و صدا را نمی‌فهمم.');
        } catch (e) { notes.push(it.file.name + ': ' + e.message); }
      }
      const all = texts.map(t => t.text).join('\n\n');
      if (all) conversationManager.setActiveContext(SOURCES.make(texts.map(t => t.name).join('، '), 'عمومی', all));
      for (const t of texts.filter(t => !t.image && t.text.length > 200)) {
        try {
          if (await window.keepSource(t.name, t.text)) notes.push('«' + t.name + '» در منابع ذخیره شد و بعد از بستن صفحه هم می‌ماند (حذف: ⚙︎ ← منابع).');
        } catch {}
      }
      if (images.length) {
        say('تصویر را برای ' + st.cfg.model + ' می‌فرستم…');
        const prompt = (q || 'این تصویر را دقیق توضیح بده.') + (all ? '\n\nمتن فایل پیوست:\n' + all.slice(0, 8000) : '');
        r = await modelManager.generateRemote([{ type: 'text', text: prompt }, ...images.map(url => ({ type: 'image_url', image_url: { url } }))], conversationManager.recentTurns(10));
        r.steps = ['ارسال تصویر به مدل بینایی'];
      } else if (all) {
        const ctx = conversationManager.getActiveContext();
        r = solveText(q, all) || (q && SOURCES.within(q, ctx));
        if (!r && q && st.hasRemote) r = await modelManager.generateRemote(q + '\n\nمتن پیوست:\n' + all.slice(0, 8000), conversationManager.recentTurns(10));
        if (!r) {
          const ocrInfo = texts.find(t => t.ocr)?.ocr;
          const head = texts.some(t => t.image)
            ? `متنی که خواندم${ocrInfo?.confidence ? ` (دقت تخمینی OCR: ${ocrInfo.confidence}٪)` : ''}:`
            : 'متنی که خواندم:';
          r = { text: (q ? 'جواب مطمئنی برای سؤالت در این متن پیدا نکردم.\n\n' : '') + head + '\n\n' + all.slice(0, 1500) + (all.length > 1500 ? '…' : '') + '\n\nدرباره‌اش سؤال بپرس.', src: 'پیوست', steps: ['خواندن روی همین دستگاه', ...(ocrInfo?.changes || [])] };
        }
      }
    } catch (e) { r = { text: 'نشد: ' + e.message, src: 'خطا', steps: ['پردازش پیوست'] }; }
    if (!r) r = { text: '', src: 'پیوست', steps: ['بررسی پیوست'] };
    if (notes.length) r.text = [r.text, ...notes].filter(Boolean).join('\n\n');
    wait.remove();
    const a = conversationManager.addAssistant(ASSISTANT.scoreResponse(r, q || '') || r);
    bubble(a);
    busy = false; $('send').disabled = false;
  }

  async function send(rawQ) {
    let q = rawQ.trim();
    if (!q || busy) return;
    busy = true; $('send').disabled = true;
    if (!conversationManager.getMessages().length) $('log').innerHTML = '';

    const { msg: u, resolved, followed } = conversationManager.addUser(q);
    bubble(u);
    if (followed) q = resolved;

    const trail = a => {
      const r = AGENTS.route(u.text);
      if (r.ids.length) a.steps = [...(a.steps || []), 'دستیار: ' + r.path];
      return a;
    };
    const done = m => {
      const scored = ASSISTANT.scoreResponse(m, u.text) || m;
      const a = conversationManager.addAssistant(trail(scored));
      bubble(a);
      busy = false; $('send').disabled = false;
    };

    const allSources = SOURCES.all();
    await BOOK.ready;
    const bookPassages = BOOK.passages ? BOOK.passages() : [];
    const combinedSources = [...allSources, ...bookPassages];
    const sourceText = combinedSources.map(x => x.text).join('\n\n');

    // ۱) برنامه‌ریز چندنیتی و اجراکننده عامل (DAG ← اجرا ← تجمیع)
    const execResult = await agentExecutor.execute(u.text, {
      context: { sourceText, sources: combinedSources },
      solvers: [
        ['شرطی', text => COND.solve(text)],
        ['شمارش و برنامه‌ریز', text => PLANNER.count(text)]
      ]
    });
    if (execResult) {
      done(execResult);
      if (execResult.art) CANVAS.open(execResult.art, true);
      return;
    }

    // ۲) دستیارها، کدنویسی، دستور زبان و توکنایزر
    const agent = AGENTS.command(u.text, t => WORDMATH.solve(t) || CODER.solve(t) || FaGrammar.solve(t) || FaTokenizer.solve(t) || ASSISTANT.solve(t));
    if (agent) return done(agent);
    const wanted = AGENTS.clean(u.text);
    const lang = CODER.solve(wanted) || FaGrammar.solve(u.text) || FaTokenizer.solve(u.text);
    if (lang) { done(lang); if (lang.art) CANVAS.open(lang.art, true); return; }

    // ۳) پرسش «چرا؟»
    if (/^\s*چرا\s*[؟?]?\s*$/.test(u.text)) {
      const last = conversationManager.getMessages().slice(0, -1).reverse().find(x => !x.me);
      const proof = last && ['ریاضی', 'منطق'].includes(last.src) && ASSISTANT.solve(u.text);
      return done(proof || {
        text: last?.steps?.length ? 'جواب قبلی این‌طور به دست آمد:\n' + last.steps.map(x => '• ' + x).join('\n') : 'جواب قبلی توضیحی ندارد. بپرس دربارهٔ چه چیزی.',
        steps: ['توضیح جواب قبلی'],
        src: 'گفتگو'
      });
    }

    // ۴) دانش پایه، راهنما و قصه‌گو
    const meta = /^\s*(قابلیت[\s\u200c]*ها(یت)?|کمک|ادامه|ادامه بده|چه کار(ی)? (می[\s\u200c]*تونی|می[\s\u200c]*توانی)( بکنی)?)\s*[؟?.!]*$/.test(u.text);
    if (!WEB.match(u.text.trim()) && !/^\s*(یاد|به ?خاطر|بخاطر|ابزار\s*بساز)/.test(q)) {
      const k = bot.answer(meta ? q.replace(/[؟?.!]/g, '').trim() : q);
      if (meta || k.src === 'قصه‌گو' || (k.src === 'دانش' && k.score === 2) || k.src === 'تجربه') {
        if (/^\s*ادامه/.test(u.text) && k.unknown) k.text = 'متنی برای ادامه در دست ندارم. بگو دربارهٔ چه چیزی بیشتر توضیح بدهم.';
        return done(k);
      }
    }

    // ۵) دستورهای اینترنتی
    if (WEB.match(u.text.trim())) {
      const wait = bubble({ text: 'دارم می‌خوانم…' }), { docs, ...w } = await WEB.run(u.text.trim());
      if (docs) conversationManager.setActiveContext(SOURCES.make(docs.map(d => d.name).join('، '), 'عمومی', docs.map(d => d.text).join('\n')));
      wait.remove();
      const a = conversationManager.addAssistant(ASSISTANT.scoreResponse(w, q) || w);
      bubble(a);
      busy = false; $('send').disabled = false;
      return;
    }

    // ۶) یادگیری، ریاضی، منطق، استدلال غیرمونوتون/زمانی/علی/وجهی و آزمون
    let r = null;
    const command = /^\s*(یاد[\s\u200c]*بگیر|به خاطر بسپار|بخاطر بسپار|ابزار)/.test(q);
    const concept = HYB.smalltalk(q) || learner.chat(q) || WORDMATH.solve(q) || (c => c && MATHX.solve(c))(ROUTER.command(q)) || ASSISTANT.solve(q) || REASON.solve(q) || HYB.concept(q) || HYB.scale(q) || HYB.describe(q, bot.memory.taught) || learner.infer(q);
    if (concept && /^(هم\s*معنی|متضاد)/.test(q)) {
      memoryManager.recordSemantic(q, 'concept_update', concept.src);
    }
    let ns = concept || command ? null : NEUROSYM.solve(q);
    if (!concept && !command && (!ns || /نتیجه نمی/.test(ns.text))) ns = FaLogic.solve(q) || ns;
    let exam = null;
    if (EXAM.looksLike(q)) exam = await EXAM.run(q, combinedSources, modelManager.getStatus().hasRemote ? p => modelManager.generateRemote(p, []) : null);
    const lab = await LAB.run(q);
    let routed = null;
    if (!lab && !exam && !concept && !ns && !command) {
      const c = ROUTER.command(q), m = c && MATHX.solve(c);
      if (m) routed = { ...m, steps: ['مدل مدیر این‌طور فهمید: ' + c, ...m.steps] };
    }
    const proved = lab || exam || concept || ns || routed;
    const own = bot.memory.taught.some(t => !t.note && HYB.norm(t.q.replace(/[؟?]/g, '')) === HYB.norm(q.replace(/[؟?]/g, '')));
    const math = proved && ['ریاضی', 'منطق'].includes(proved.src);
    const unclear = !proved && !command && ASSISTANT.explain(q);
    const activeCtx = conversationManager.getActiveContext();
    const own_src = !proved && !unclear && !command && !own && !/کتاب|صفحه/.test(q)
      ? EVIDENCE.annotate(q, (activeCtx && SOURCES.within(q, activeCtx)) || SOURCES.answer(q), allSources)
      : null;
    const fromPdf = BOOK.command(q, bookSay()) || (!math && !unclear && !command && !own && !HYB.smalltalk(q) ? await fromBook(q) : null);
    const cited = own_src && fromPdf?.pages ? { ...own_src, pages: fromPdf.pages } : own_src;
    const st = modelManager.getStatus();

    const runLocalWithWait = async (promptQ, srcText, memText, multiSources) => {
      const el = bubble({ text: '…' }), box = el.querySelector('.txt');
      try {
        return await modelManager.generateLocal(
          promptQ, srcText, memText,
          t => { box.textContent = t || '…'; $('log').scrollTop = 1e9; },
          { sources: multiSources, summary: conversationManager.rollingSummary() }
        );
      } finally { el.remove(); }
    };

    if (unclear) r = unclear;
    else if (fromPdf && !cited) r = fromPdf;
    else if (proved) r = proved;
    else if (cited) r = cited;
    else if (st.ready && modelManager.isOnlyLocal() && !command) {
      const k = bot.answer(q), at = SKILLS.findAtlas(q);
      if (['ریاضی', 'منطق', 'تجربه', 'ترفند'].includes(k.src)) r = k;
      else if ((r = await HYB.search(q, bot.memory.taught, []).catch(() => null))) r.fb = undefined;
      else if (!at || SOURCES.isMedical(q)) r = { text: 'برای این سؤال منبعی ندارم و حدس نمی‌زنم.\nدر ⚙︎ ← منابع، متن یا PDF معتبر اضافه کن، یا بنویس: وب: ' + q, src: 'نمی‌دانم', unknown: true, steps: ['حافظه و منابع بررسی شد'] };
      else try { r = await runLocalWithWait(q, at.d.slice(0, 900), '', combinedSources.slice(0, 3)); } catch (e) { r = { text: 'مدل خطا داد: ' + e.message, src: 'خطا', steps: ['اجرای مدل'] }; }
    } else {
      r = bot.answer(q);
      if (!command && !['ریاضی', 'منطق', 'تجربه', 'ترفند'].includes(r.src)) {
        const h = await HYB.search(q, bot.memory.taught, window.CHUNKS).catch(() => null);
        if (h && h.src === 'درسنامه' && st.ready) {
          try {
            const multi = h.candidates || [{ name: h.evidence?.sourceName || 'درسنامه', text: h.text }];
            const w = await runLocalWithWait(q, h.text, h.text, multi);
            if (w.text && !/^مدل جوابی/.test(w.text)) {
              h.text = w.text;
              h.src = 'مدل خودم + حافظه';
              h.contextInfo = w.contextInfo;
              h.steps = [...h.steps, ...w.steps, `رمزگشایی تقویت‌شده با حافظه (λ=${modelManager.getLam()})`];
            }
          } catch {}
        }
        if (h) r = h;
      }
    }

    if (r?.unknown && !st.ready && st.hasRemote) {
      const w = bubble({ text: 'دارم فکر می‌کنم…' });
      try { r = await modelManager.generateRemote(null, conversationManager.recentTurns(14)); }
      catch (e) { r = { text: 'به مدل بزرگ وصل نشدم (' + e.message + '). آدرس، کلید یا اینترنت را چک کن.', src: 'خطا', steps: ['درخواست ناموفق'] }; }
      w.remove();
    }

    if (followed) r.steps = ['حافظه گفتگو: ' + q, ...(r.steps || [])];
    const scored = ASSISTANT.scoreResponse(r, u.text) || r;
    const a = conversationManager.addAssistant(scored);
    bubble(a);
    busy = false; $('send').disabled = false;
  }

  const grow = () => { const t = $('inp'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  $('form').onsubmit = e => { e.preventDefault(); if (busy) return; const v = $('inp').value; $('inp').value = ''; grow(); ATTACH.has() ? sendFiles(v.trim()) : send(v); };
  $('inp').oninput = grow;
  $('inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('form').requestSubmit(); } };

  const tools = {
    '➗ ریاضی': [['ترکیب', 'ترکیب 10 از 3'], ['جایگشت', 'جایگشت 5 از 2'], ['ب‌م‌م', 'ب م م 48 18'], ['پیمانه', '17 به پیمانه 5'], ['تجزیه', 'تجزیه 360'], ['جدول درستی', 'جدول درستی p -> q'], ['مجموعه', 'اشتراک {1,2,3} و {2,3,4}'], ['دترمینان', 'دترمینان [[1,2],[3,4]]'], ['وارون', 'وارون [[2,1],[1,1]]'], ['دستگاه', 'حل دستگاه 2x+y=5; x-y=1'], ['حساب', '(12+8)*3']],
    '🧭 چندنیتی': [['مدل PDF+ریاضی+اثبات', 'یک مدل هوش مصنوعی بساز که داده های پی دی اف را بخواند، روابط ریاضی را استخراج کند و نتیجه را با منبع اثبات کند'], ['پیش‌فرض/استثنا', 'معمولاً پرندگان پرواز می‌کنند. پنگوئن پرنده است. پنگوئن پرواز نمی‌کند. آیا پنگوئن پرواز می‌کند؟'], ['زمانی', 'علی قبل از رضا رسید. رضا قبل از سارا رسید. آیا علی قبل از سارا رسید؟'], ['علی', 'باران باعث خیس شدن زمین می‌شود. خیس شدن زمین موجب لغزندگی می‌شود. آیا باران باعث لغزندگی می‌شود؟'], ['وجهی', 'حتماً باران می‌بارد. اگر باران ببارد، شاید ترافیک شود. آیا ترافیک می‌شود؟']],
    '✍️ دستور زبان': [['نقش کلمه‌ها', 'دستور: علی کتاب را در کتابخانه خواند'], ['ویرایش متن', 'ویرایش: من كتاب ها را می خوانند ,خیلی خوب است'], ['توکن', 'توکن: علی کتاب‌هایش را نخرید'], ['پاکسازی PDF', 'پاکسازی: ']],
    '💻 کدنویسی': [['سایت', 'یک سایت فرش فروشی لنیز بساز'], ['WebGL', 'کد: وب جی ال مکعب'], ['Angular', 'کد: انگولار لیست کار'], ['Vite', 'کد: ویت لیست کار'], ['پایتون', 'کد: پایتون لیست کار'], ['CSS', 'کد: سی اس اس گرید'], ['JS', 'کد: جاوااسکریپت رویداد'], ['Wasm', 'کد: وب اسمبلی'], ['الگوریتم', 'کد: الگوریتم ژنتیک'], ['رفع خطا', 'رفع خطا: ']],
    '🧠 منطق': [['اثبات', 'هر انسان فانی است. سقراط انسان است. آیا سقراط فانی است؟'], ['شرط', 'اگر باران ببارد، زمین خیس است. زمین خیس نیست. آیا باران می‌بارد؟'], ['چه کسی', 'هر انسان فانی است. سقراط انسان است. چه کسی فانی است؟'], ['نتیجه‌گیری', 'علی مهندس است. هر مهندسی دقیق است. چه نتیجه‌ای می‌گیریم؟'], ['ترجمه به منطق', 'به منطق: هر گربه‌ای که سیاه است شیطان است'], ['توکن‌ها', 'توکن: علی کتاب‌هایش را نخرید']]
  };
  const chip = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; return b; };
  function showChips(open) {
    const box = $('chips'); box.textContent = '';
    if (open) {
      box.appendChild(chip('✕ بستن', () => showChips()));
      tools[open].forEach(([l, sample]) => box.appendChild(chip(l, () => { $('inp').value = sample; grow(); $('inp').focus(); })));
      return;
    }
    Object.keys(tools).forEach(k => box.appendChild(chip(k, () => showChips(k))));
    box.appendChild(chip('🌐 اینترنت', () => { $('inp').value = 'وب: '; grow(); $('inp').focus(); }));
    [['🗺 اطلس', 'تاریخچه هوش مصنوعی'], ['📖 داستان', 'یک داستان علمی تخیلی بگو'], ['▶️ ادامه', 'ادامه'], ['🛠 ابزارساز', 'ابزار سازی'], ['📅 تاریخ', 'امروز چندمه'], ['🌫 فازی', 'منطق فازی چیست'], ['✨ قابلیت‌ها', 'قابلیت ها']]
      .forEach(([l, q]) => box.appendChild(chip(l, () => send(q))));
  }
  showChips();

  $('emb').onclick = async () => { const b = $('emb'); b.disabled = true; try { await HYB.loadEmbeddings(p => p.progress && (b.textContent = Math.round(p.progress) + '٪')); b.textContent = 'امبدینگ فعال ✅'; } catch { b.disabled = false; b.textContent = 'ناموفق، دوباره'; } };
  $('lam').value = modelManager.getLam();
  $('lam').onchange = () => { modelManager.setLam(+$('lam').value); ls.set('lam', +$('lam').value); };
  if ($('ctxwin')) {
    $('ctxwin').value = modelManager.getContextBudget();
    $('ctxwin').onchange = () => modelManager.setContextBudget(+$('ctxwin').value);
  }
  $('exptrain').onclick = () => { const t = HYB.trainData(bot.memory.taught); if (!t) return alert('هنوز چیزی یاد نداده‌اید.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/jsonl' })); a.download = 'my-taught-train.jsonl'; a.click(); };
  $('new').onclick = () => { if (busy || (conversationManager.getMessages().length && !confirm('گفتگو پاک شود؟'))) return; conversationManager.reset(); SKILLS.resetStory(); render(); };
  const count = () => $('count').textContent = learner.list().length + ' مورد';
  const editor = FaEditor(learner, count);
  $('gear').onclick = () => {
    const cfg = modelManager.getConfig();
    $('reader').checked = ls.get('reader', false);
    ['url', 'key', 'model'].forEach(k => $(k).value = cfg[k] || '');
    $('vision').checked = !!cfg.vision;
    if ($('ctxwin')) $('ctxwin').value = modelManager.getContextBudget();
    editor.open(); count(); bookStat(); updateMemoryStats(); $('dlg').showModal();
  };
  const bookStat = () => BOOK.ready.then(() => { $('bstat').textContent = BOOK.status(); $('bdel').disabled = !BOOK.has(); });
  $('bdel').onclick = async () => { if (!confirm('کتاب و متن خوانده‌شده‌ی آن حذف شود؟')) return; try { await BOOK.remove(); } catch { alert('حذف نشد؛ دوباره امتحان کن'); } bookStat(); };
  $('close').onclick = () => $('dlg').close();
  $('ok').onclick = () => {
    const u = $('url').value.trim();
    if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(u)) return alert('آدرس باید با https:// شروع شود');
    const cfg = { url: u, key: $('key').value.trim(), model: $('model').value.trim(), vision: $('vision').checked };
    modelManager.setConfig(cfg); ls.set('cfg', cfg); updateMode(); $('dlg').close();
  };
  $('exp').onclick = () => {
    const payload = { ...bot.memory, hyb: HYB.memory, separated: memoryManager.exportAll() };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    a.download = 'alireza-yazdi-lm-memory.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('imp').onchange = async e => {
    try {
      const o = JSON.parse(await e.target.files[0].text());
      bot.importMemory(o);
      if (o.hyb) HYB.restore(o.hyb);
      if (o.separated) memoryManager.importAll(o.separated);
      editor.open(); count(); updateMemoryStats();
    } catch { alert('این فایل پشتیبان معتبر نیست'); }
    e.target.value = '';
  };
  $('wipe').onclick = () => {
    if (confirm('همه چیزهایی که یادش داده‌ای پاک شود؟')) {
      bot.clear(); HYB.restore({}); memoryManager.clear(); editor.open(); count(); updateMemoryStats();
    }
  };
  $('mfile').onchange = async e => {
    const fs = [...e.target.files], j = fs.find(f => /\.json$/i.test(f.name)), b = fs.find(f => /\.bin$/i.test(f.name));
    e.target.value = '';
    if (!j || !b) return alert('هر دو فایل را با هم انتخاب کن: model.bin و model.json');
    $('mstat').textContent = 'در حال بارگذاری…';
    try { await modelManager.saveCustomModel(j, b); }
    catch (x) { updateMode(); modelManager.startMini().catch(() => {}); return alert(x.message); }
  };
  $('mdel').onclick = async () => { if (!confirm('مدل از این گوشی حذف شود؟')) return; await modelManager.removeCustomModel(); };
  $('reader').checked = ls.get('reader', false);
  $('reader').onchange = e => ls.set('reader', e.target.checked);
  $('only').checked = modelManager.isOnlyLocal();
  $('only').onchange = e => { modelManager.setOnlyLocal(e.target.checked); ls.set('only', e.target.checked); updateMode(); };

  for (const x of [...bot.memory.taught]) {
    if (/^با\s+\S+\s+هم[\s\u200c]*معنی\s+و\s+متضاد\s+\S+\s+است$/.test(x.a) && HYB.scale(x.q + ' ' + x.a)) {
      bot.memory.taught.splice(bot.memory.taught.indexOf(x), 1);
      ls.set('mem', bot.memory);
    }
  }
  render(); updateMode();
  modelManager.init();
})();
