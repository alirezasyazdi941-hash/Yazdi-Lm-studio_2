/* پنجرهٔ تنظیمات: حافظه، آموخته‌ها، کتاب، اینترنت و مدل */
(function (root) {
  function init({ $, ls, memory, models, bot, learner, updateMode }) {
    function updateMemoryStats() {
      const el = $('memstats');
      if (!el) return;
      const st = memory.stats();
      const brier = ASSISTANT.brierScore();
      el.textContent = Object.values(st).map(x => `${x.label}: ${x.count}`).join(' · ')
        + (brier !== null ? ` · Brier: ${brier}` : '');
    }

    $('emb').onclick = async () => { const b = $('emb'); b.disabled = true; try { await HYB.loadEmbeddings(p => p.progress && (b.textContent = Math.round(p.progress) + '٪')); b.textContent = 'امبدینگ فعال ✅'; } catch { b.disabled = false; b.textContent = 'ناموفق، دوباره'; } };
    $('lam').value = models.getLam();
    $('lam').onchange = () => { models.setLam(+$('lam').value); ls.set('lam', +$('lam').value); };
    if ($('ctxwin')) {
      $('ctxwin').value = models.getContextBudget();
      $('ctxwin').onchange = () => models.setContextBudget(+$('ctxwin').value);
    }
    $('exptrain').onclick = () => { const t = HYB.trainData(bot.memory.taught); if (!t) return alert('هنوز چیزی یاد نداده‌اید.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/jsonl' })); a.download = 'my-taught-train.jsonl'; a.click(); };
    const count = () => $('count').textContent = learner.list().length + ' مورد';
    const editor = FaEditor(learner, count);
    function open() {
      const cfg = models.getConfig();
      $('reader').checked = ls.get('reader', false);
      ['url', 'key', 'model'].forEach(k => $(k).value = cfg[k] || '');
      $('vision').checked = !!cfg.vision;
      if ($('ctxwin')) $('ctxwin').value = models.getContextBudget();
      editor.open(); count(); bookStat(); updateMemoryStats(); $('dlg').showModal();
    }
    $('gear').onclick = open;
    const bookStat = () => BOOK.ready.then(() => { $('bstat').textContent = BOOK.status(); $('bdel').disabled = !BOOK.has(); });
    $('bdel').onclick = async () => { if (!confirm('همه‌ی کتاب‌ها و متن خوانده‌شده‌شان حذف شود؟')) return; try { await BOOK.remove(); } catch { alert('حذف نشد؛ دوباره امتحان کن'); } bookStat(); };
    $('close').onclick = () => $('dlg').close();
    $('ok').onclick = () => {
      const u = $('url').value.trim();
      if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(u)) return alert('آدرس باید با https:// شروع شود');
      const cfg = { url: u, key: $('key').value.trim(), model: $('model').value.trim(), vision: $('vision').checked };
      models.setConfig(cfg); ls.set('cfg', cfg); updateMode(); $('dlg').close();
    };
    $('exp').onclick = () => {
      const payload = { ...bot.memory, hyb: HYB.memory, separated: memory.exportAll() };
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
        if (o.separated) memory.importAll(o.separated);
        editor.open(); count(); updateMemoryStats();
      } catch { alert('این فایل پشتیبان معتبر نیست'); }
      e.target.value = '';
    };
    $('wipe').onclick = () => {
      if (confirm('همه چیزهایی که یادش داده‌ای پاک شود؟')) {
        bot.clear(); HYB.restore({}); memory.clear(); editor.open(); count(); updateMemoryStats();
      }
    };
    $('mfile').onchange = async e => {
      const fs = [...e.target.files], j = fs.find(f => /\.json$/i.test(f.name)), b = fs.find(f => /\.bin$/i.test(f.name));
      e.target.value = '';
      if (!j || !b) return alert('هر دو فایل را با هم انتخاب کن: model.bin و model.json');
      $('mstat').textContent = 'در حال بارگذاری…';
      try { await models.saveCustomModel(j, b); }
      catch (x) { updateMode(); models.startMini().catch(() => {}); return alert(x.message); }
    };
    $('mdel').onclick = async () => { if (!confirm('مدل از این گوشی حذف شود؟')) return; await models.removeCustomModel(); };
    $('reader').checked = ls.get('reader', false);
    $('reader').onchange = e => ls.set('reader', e.target.checked);
    $('only').checked = models.isOnlyLocal();
    $('only').onchange = e => { models.setOnlyLocal(e.target.checked); ls.set('only', e.target.checked); updateMode(); };

    return { open };
  }

  root.ChatSettings = { init };
})(window);
