/* نقطهٔ شروع برنامه: فقط سرویس‌ها و ماژول‌های گفتگو را می‌سازد و به هم وصل می‌کند.
     chat-intents.js     سلام و احوال‌پرسی
     chat-steps.js       مسیرهای پاسخ‌دهی به ترتیب اولویت
     chat-controller.js  چرخهٔ ارسال تا نمایش
     chat-view.js        حباب‌ها و دکمه‌ها
     chat-book.js / chat-files.js / chat-chips.js / chat-settings.js */
(async () => {
  const $ = id => document.getElementById(id);
  const ls = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('aylm.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('aylm.' + k, JSON.stringify(v)); } catch {} }
  };
  const showStatus = st => {
    $('mode').textContent = st.modeText + ' · نسخه ۲۰';
    $('mstat').textContent = st.modelLabel;
  };

  // ۱) مدیر حافظه ۶ لایه‌ای (مکالمه، دانشی، رویدادی، معنایی، ترجیحات، ابزارها)
  Object.values(MemoryManager.LAYERS).forEach(l => l.limit *= 10);
  const memoryStore = await IdbStore.open();
  const memoryManager = MemoryManager.create(memoryStore);
  MemorySamples.seed(memoryManager, memoryStore);

  // همگام‌سازی ترجیحات اولیه از کلیدهای قدیمی به لایه preferences
  if (memoryManager.getPref('apiCfg') == null && ls.get('cfg', null)) memoryManager.setPref('apiCfg', ls.get('cfg', {}));
  if (memoryManager.getPref('lam') == null) memoryManager.setPref('lam', ls.get('lam', 0.8));
  if (memoryManager.getPref('onlyLocal') == null) memoryManager.setPref('onlyLocal', ls.get('only', false));
  if (memoryManager.getPref('contextWindow') == null) memoryManager.setPref('contextWindow', 2048);

  // ۲) مدیر مدل (مدل محلی با کانتکست >384، IndexedDB، بسته‌بندی چندمنبعی و مدل بزرگ)
  const modelManager = ModelManager.create({
    memory: memoryManager,
    onStateChange: showStatus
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
  const syncKnowledge = () => memoryManager.importAll({ knowledge: [...memoryManager.list('knowledge').filter(x => x.sample), ...(bot.memory.taught || [])] });
  const learner = FaLearn({ H: HYB, bot, saveBot: () => { ls.set('mem', bot.memory); syncKnowledge(); } });
  syncKnowledge();
  /* واسطهٔ خواندن صفحه فقط با اجازهٔ کاربر */
  WEB.setup({
    allow: () => {
      if (ls.get('reader', false)) return true;
      const yes = confirm('این سایت اجازهٔ خواندن مستقیم نمی‌دهد.\nنشانی صفحه برای سرویس بیرونی r.jina.ai فرستاده شود تا متنش را برگرداند؟\nنشانی‌های خصوصی یا دارای رمز را نده. (در ⚙︎ می‌توانی لغو کنی)');
      if (yes) ls.set('reader', true);
      return yes;
    }
  });

  /* ---- ماژول‌های گفتگو ---- */
  const conversation = conversationManager, models = modelManager;
  const updateMode = () => showStatus(models.getStatus());
  const view = ChatView.create({
    log: $('log'),
    onFeedback: (m, good) => {
      HYB.feedback(m.fb, good);
      if (typeof m.confidence === 'number') ASSISTANT.recordOutcome(m.confidence, good);
      memoryManager.recordEvent('feedback', { good, src: m.src, confidence: m.confidence });
    },
    onRetry: q => chat.send(q),
    onSources: () => settings.open(),
    onDownload: (id, kind) => docs.download(id, kind)
  });
  const book = ChatBook.create({ view, conversation, models });
  let trBox = null;
  const docs = DocTranslate.create({
    models,
    notify: r => { trBox?.remove(); view.bubble(conversation.addAssistant(r)); },
    progress: t => { if (!trBox?.isConnected) trBox = view.bubble({ text: t, transient: true }); else trBox.querySelector('.txt').textContent = t; }
  });
  const chat = ChatController.create({
    conversation, view,
    steps: ChatSteps.create({ view, conversation, models, memory: memoryManager, bot, learner, executor: agentExecutor, book, bookSay: book.say, brain: BrainSetup.create(), docs }),
    files: ChatFiles.create({ view, conversation, models, bot, bookSay: book.say, docs }),
    score: (reply, q) => ASSISTANT.scoreResponse(reply, q),
    route: q => AGENTS.route(q),
    sources: async () => {
      const allSources = SOURCES.all();
      await BOOK.ready;
      return { allSources, sources: [...allSources, ...(BOOK.passages ? BOOK.passages() : [])] };
    },
    openArt: art => CANVAS.open(art, true),
    hasAttachments: () => ATTACH.has(),
    onBusy: v => { $('send').disabled = v; }
  });
  const settings = ChatSettings.init({ $, ls, memory: memoryManager, models, bot, learner, updateMode });

  /* ---- کادر پیام ---- */
  const grow = () => { const t = $('inp'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  const fill = text => { $('inp').value = text; grow(); $('inp').focus(); };
  $('form').onsubmit = e => {
    e.preventDefault();
    if (chat.isBusy()) return;
    const v = $('inp').value; $('inp').value = ''; grow();
    chat.send(v);
  };
  $('inp').oninput = grow;
  $('inp').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('form').requestSubmit(); } };
  ChatChips.mount($('chips'), { fill, send: chat.send });
  $('new').onclick = () => {
    if (chat.isBusy() || (conversation.getMessages().length && !confirm('گفتگو پاک شود؟'))) return;
    conversation.reset(); SKILLS.resetStory(); view.render([]);
  };

  for (const x of [...bot.memory.taught]) {
    if (/^با\s+\S+\s+هم[\s\u200c]*معنی\s+و\s+متضاد\s+\S+\s+است$/.test(x.a) && HYB.scale(x.q + ' ' + x.a)) {
      bot.memory.taught.splice(bot.memory.taught.indexOf(x), 1);
      ls.set('mem', bot.memory);
    }
  }
  view.render(conversation.getMessages()); updateMode();
  models.init();
})();
