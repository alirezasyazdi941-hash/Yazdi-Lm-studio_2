/* مسیرهای پاسخ‌دهی به ترتیب اولویت. هر گام یا پاسخ می‌دهد یا null (نوبت گام بعد).
   خروجی گام: { reply, finish, art }
     finish: 'agent' امتیازدهی + نام دستیار در استدلال | 'web' امتیازدهی | 'main' امتیازدهی + حافظهٔ گفتگو
     art:    اگر true، کد ساخته‌شده خودکار در کنواس باز شود */
(function (root) {
  function create({ view, conversation, models, memory, bot, learner, executor, book, bookSay, brain, docs }) {
    const agent = (reply, art) => reply ? { reply, finish: 'agent', art: !!art && !!reply.art } : null;

    /** سلام، تشکر، خداحافظی… پیش از همهٔ موتورها، مگر کاربر خودش جوابی یاد داده باشد */
    function greeting({ raw }) {
      const key = s => HYB.norm(String(s).replace(/[؟?!.]/g, '')).trim();
      if (bot.memory.taught.some(t => !t.note && key(t.q) === key(raw))) return null;
      return agent(ChatIntents.reply(raw));
    }

    /** مغز: فهم نیت، رأی دستیارها و اجرای فقط برگزیده‌ها. اگر کسی مطمئن نبود، زنجیرهٔ کامل ادامه می‌دهد */
    async function experts({ raw }) {
      const key = s => HYB.norm(String(s).replace(/[؟?!.]/g, '')).trim();
      if (bot.memory.taught.some(t => !t.note && key(t.q) === key(raw))) return null;
      const reply = await brain.handle(BrainIntent.analyze(raw));
      return reply ? { reply, finish: 'web' } : null;
    }

    /** برنامه‌ریز چندنیتی (DAG) و حل‌کننده‌های شرطی/شمارشی */
    async function planner({ raw, sources }) {
      const r = await executor.execute(raw, {
        context: { sourceText: sources.map(x => x.text).join('\n\n'), sources },
        solvers: [['شرطی', t => COND.solve(t)], ['شمارش و برنامه‌ریز', t => PLANNER.count(t)]]
      });
      return agent(r, true);
    }

    /** دستیارها، کدنویسی، دستور زبان و توکنایزر */
    function assistants({ raw }) {
      const command = AGENTS.command(raw, t => WORDMATH.solve(t) || CODER.solve(t) || FaGrammar.solve(t) || FaTokenizer.solve(t) || ASSISTANT.solve(t));
      if (command) return agent(command);
      return agent(CODER.solve(AGENTS.clean(raw)) || FaGrammar.solve(raw) || FaTokenizer.solve(raw), true);
    }

    /** «چرا؟» دربارهٔ جواب قبلی */
    function why({ raw }) {
      if (!/^\s*چرا\s*[؟?]?\s*$/.test(raw)) return null;
      const last = conversation.getMessages().slice(0, -1).reverse().find(x => !x.me);
      const proof = last && ['ریاضی', 'منطق'].includes(last.src) && ASSISTANT.solve(raw);
      return agent(proof || {
        text: last?.steps?.length ? 'جواب قبلی این‌طور به دست آمد:\n' + last.steps.map(x => '• ' + x).join('\n') : 'جواب قبلی توضیحی ندارد. بپرس دربارهٔ چه چیزی.',
        steps: ['توضیح جواب قبلی'],
        src: 'گفتگو'
      });
    }

    /** دانش پایه، راهنما و قصه‌گو */
    function basics({ q, raw }) {
      const meta = /^\s*(قابلیت[\s\u200c]*ها(یت)?|کمک|ادامه|ادامه بده|چه کار(ی)? (می[\s\u200c]*تونی|می[\s\u200c]*توانی)( بکنی)?)\s*[؟?.!]*$/.test(raw);
      if (WEB.match(raw.trim()) || /^\s*(یاد|به ?خاطر|بخاطر|ابزار\s*بساز)/.test(q)) return null;
      const k = bot.answer(meta ? q.replace(/[؟?.!]/g, '').trim() : q);
      if (!(meta || k.src === 'قصه‌گو' || (k.src === 'دانش' && k.score === 2) || k.src === 'تجربه')) return null;
      if (/^\s*ادامه/.test(raw) && k.unknown) k.text = 'متنی برای ادامه در دست ندارم. بگو دربارهٔ چه چیزی بیشتر توضیح بدهم.';
      return agent(k);
    }

    /** دستورهای اینترنتی: وب: / بخوان: / استنتاج: */
    async function web({ raw }) {
      if (!WEB.match(raw.trim())) return null;
      const wait = view.wait('دارم می‌خوانم…');
      try {
        const { docs, ...reply } = await WEB.run(raw.trim());
        if (docs) conversation.setActiveContext(SOURCES.make(docs.map(d => d.name).join('، '), 'عمومی', docs.map(d => d.text).join('\n')));
        return { reply, finish: 'web' };
      } finally { wait.remove(); }
    }

    const runLocal = async (promptQ, srcText, memText, multiSources) => {
      const wait = view.wait('…');
      try {
        return await models.generateLocal(
          promptQ, srcText, memText,
          t => wait.say(t || '…'),
          { sources: multiSources, summary: conversation.rollingSummary() }
        );
      } finally { wait.remove(); }
    };

    /** مسیر اصلی: یادگیری، ریاضی، منطق، منابع، کتاب و مدل */
    async function reasoning({ q, sources: combinedSources, allSources }) {
        let r = null;
      const command = /^\s*(یاد[\s\u200c]*بگیر|به خاطر بسپار|بخاطر بسپار|ابزار)/.test(q);
      const concept = HYB.smalltalk(q) || learner.chat(q) || WORDMATH.solve(q) || (c => c && MATHX.solve(c))(ROUTER.command(q)) || ASSISTANT.solve(q) || REASON.solve(q) || HYB.concept(q) || HYB.scale(q) || HYB.describe(q, bot.memory.taught) || learner.infer(q);
      if (concept && /^(هم\s*معنی|متضاد)/.test(q)) {
        memory.recordSemantic(q, 'concept_update', concept.src);
      }
      let ns = concept || command ? null : NEUROSYM.solve(q);
      if (!concept && !command && (!ns || /نتیجه نمی/.test(ns.text))) ns = FaLogic.solve(q) || ns;
      let exam = null;
      if (EXAM.looksLike(q)) exam = await EXAM.run(q, combinedSources, models.getStatus().hasRemote ? p => models.generateRemote(p, []) : null);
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
      const activeCtx = conversation.getActiveContext();
      const own_src = !proved && !unclear && !command && !own && !/کتاب|صفحه/.test(q)
        ? Quality.filter(EVIDENCE.annotate(q, (activeCtx && conversation.getContexts().slice().reverse().reduce((hit, c) => hit || SOURCES.within(q, c), null)) || SOURCES.answer(q), allSources))
        : null;
      const fromPdf = BOOK.command(q, bookSay()) || (!math && !unclear && !command && !own && !HYB.smalltalk(q) ? Quality.filter(await book.answer(q)) : null);
      const cited = own_src && fromPdf?.pages ? { ...own_src, pages: fromPdf.pages, book: fromPdf.book } : own_src;
      const st = models.getStatus();

      if (unclear) r = unclear;
      else if (fromPdf && !cited) r = fromPdf;
      else if (proved) r = proved;
      else if (cited) r = cited;
      else if (st.ready && models.isOnlyLocal() && !command) {
        const k = bot.answer(q), at = SKILLS.findAtlas(q);
        if (['ریاضی', 'منطق', 'تجربه', 'ترفند'].includes(k.src)) r = k;
        else if ((r = await HYB.search(q, bot.memory.taught, []).catch(() => null))) r.fb = undefined;
        else if (!at || SOURCES.isMedical(q)) r = { text: 'برای این سؤال منبعی ندارم و حدس نمی‌زنم.\nدر ⚙︎ ← منابع، متن یا PDF معتبر اضافه کن، یا بنویس: وب: ' + q, src: 'نمی‌دانم', unknown: true, steps: ['حافظه و منابع بررسی شد'] };
        else try { r = await runLocal(q, at.d.slice(0, 900), '', combinedSources.slice(0, 3)); } catch (e) { r = { text: 'مدل خطا داد: ' + e.message, src: 'خطا', steps: ['اجرای مدل'] }; }
      } else {
        r = bot.answer(q);
        if (!command && !['ریاضی', 'منطق', 'تجربه', 'ترفند'].includes(r.src)) {
          const h = await HYB.search(q, bot.memory.taught, window.CHUNKS).catch(() => null);
          if (h && h.src === 'درسنامه' && st.ready) {
            try {
              const multi = h.candidates || [{ name: h.evidence?.sourceName || 'درسنامه', text: h.text }];
              const w = await runLocal(q, h.text, h.text, multi);
              if (w.text && !/^مدل جوابی/.test(w.text)) {
                h.text = w.text;
                h.src = 'مدل خودم + حافظه';
                h.contextInfo = w.contextInfo;
                h.steps = [...h.steps, ...w.steps, `رمزگشایی تقویت‌شده با حافظه (λ=${models.getLam()})`];
              }
            } catch {}
          }
          if (h) r = h;
        }
      }

      if (r?.unknown && !st.ready && st.hasRemote) {
        const w = view.wait('دارم فکر می‌کنم…');
        try { r = await models.generateRemote(null, conversation.recentTurns(14)); }
        catch (e) { r = { text: 'به مدل بزرگ وصل نشدم (' + e.message + '). آدرس، کلید یا اینترنت را چک کن.', src: 'خطا', steps: ['درخواست ناموفق'] }; }
        w.remove();
      }
      return { reply: r, finish: 'main' };
    }

    /** ترجمه‌ی کامل سند و دستورهایش؛ پیش از مترجم جمله */
    async function documents({ raw }) {
      const c = docs && DocTranslate.parse(raw);
      return c ? { reply: await docs.command(c), finish: 'web' } : null;
    }

    return [documents, greeting, experts, planner, assistants, why, basics, web, reasoning];
  }

  root.ChatSteps = { create };
})(window);
