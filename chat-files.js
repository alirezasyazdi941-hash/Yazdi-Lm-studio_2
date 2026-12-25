/* پیام همراه پیوست: خواندن فایل، تصویر و PDF و پاسخ از روی متن آن‌ها */
(function (root) {
  const SOLVE = /حل|حساب|جواب|چند|محاسبه/;

  function create({ view, conversation, models, bot, bookSay, docs }) {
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

    async function send(q) {
      view.clearHero();
    const items = ATTACH.take(), att = [], texts = [], images = [], notes = [];
    for (const it of items) {
      const a = { kind: it.kind, name: it.file.name };
      if (it.kind === 'image') try { a.thumb = await ATTACH.dataURL(it.file, 240, .7); } catch {}
      else if (it.kind !== 'file') a.url = it.url;
      att.push(a);
    }
    const { msg: u } = conversation.addUser(q || '(پیوست)', { att: att.map(({ url, ...x }) => x) });
    view.bubble({ ...u, att });
    let added = 0;
    const wait = view.wait('دارم می‌خوانم…'), say = wait.say;
    let r = null;
    const ask = DocTranslate.parse(q), doc = ask?.cmd === 'start' ? ask : null;
    const st = models.getStatus();
    try {
      for (const it of items) {
        try {
          if (/\.pdf$/i.test(it.file.name)) {
            say('کتاب را باز می‌کنم…');
            await BOOK.ready; const no = await BOOK.add(it.file, bookSay()); added = no;
            notes.push('«' + it.file.name + '» کتاب شماره‌ی ' + no.toLocaleString('fa') + ' شد. کتاب‌های قبلی سر جایشان هستند؛ کتاب‌ها به نوبت صفحه‌به‌صفحه خوانده و روی همین گوشی نگه داشته می‌شوند. همین حالا هم می‌توانی از صفحه‌های خوانده‌شده بپرسی.\nدستورها: کتاب‌ها · کتاب ۱ · حذف کتاب ۱ · توقف کتاب · ادامه کتاب · صفحه ۱۲۰' + (q && !doc ? '\n\nسؤالت را بعد از خوانده‌شدن چند صفحه دوباره بفرست.' : ''));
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
      const pdf = items.find(it => /\.pdf$/i.test(it.file.name));
      if (doc && added) {
        await BOOK.ready;
        const t = await docs.book(added, doc.to);
        notes.push(t.text); r = { text: '', src: 'مترجم', steps: ['مترجم سند'], dl: t.dl };
      }
      const all = texts.map(t => t.text).join('\n\n');
      if (all) conversation.setActiveContext(SOURCES.make(texts.map(t => t.name).join('، '), 'عمومی', all));
      for (const t of texts.filter(t => !t.image && t.text.length > 200)) {
        try {
          if (await window.keepSource(t.name, t.text)) notes.push('«' + t.name + '» در منابع ذخیره شد و بعد از بستن صفحه هم می‌ماند (حذف: ⚙︎ ← منابع).');
        } catch {}
      }
      if (images.length) {
        say('تصویر را برای ' + st.cfg.model + ' می‌فرستم…');
        const prompt = (q || 'این تصویر را دقیق توضیح بده.') + (all ? '\n\nمتن فایل پیوست:\n' + all.slice(0, 8000) : '');
        r = await models.generateRemote([{ type: 'text', text: prompt }, ...images.map(url => ({ type: 'image_url', image_url: { url } }))], conversation.recentTurns(10));
        r.steps = ['ارسال تصویر به مدل بینایی'];
      } else if (all && doc && !pdf && !texts.some(t => t.image)) {
        r = await docs.textFile(texts.map(t => t.name).join('، '), all, doc.to);
      } else if (all) {
        const ctx = conversation.getActiveContext();
        r = (await Translator.file(q, all, async n => (await fetch(n)).json())) || solveText(q, all) || (q && SOURCES.within(q, ctx));
        if (!r && q && st.hasRemote) r = await models.generateRemote(q + '\n\nمتن پیوست:\n' + all.slice(0, 8000), conversation.recentTurns(10));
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
    const a = conversation.addAssistant(ASSISTANT.scoreResponse(r, q || '') || r);
    view.bubble(a);
  }


    return { send };
  }

  root.ChatFiles = { create };
})(window);
