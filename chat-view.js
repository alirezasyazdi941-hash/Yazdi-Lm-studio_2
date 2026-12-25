/* نمایش گفتگو: ساخت حباب پیام، دکمه‌ها، وضعیت «در حال کار». هیچ منطق پاسخ‌دهی اینجا نیست. */
(function (root) {
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');

  function confidenceTag(m) {
    if (!m.calibration && typeof m.confidence !== 'number') return '';
    const pct = m.calibration?.percent ?? Math.round(m.confidence * 100);
    const lbl = m.calibration?.label ? ` · ${m.calibration.label}` : '';
    return ` · اطمینان ${pct}٪${lbl}`;
  }

  /**
   * @param log        ظرف پیام‌ها
   * @param onFeedback (message, good) پس از 👍/👎
   * @param onRetry    (question) فرستادن دوبارهٔ پرسش
   * @param onSources  باز کردن تنظیمات منابع
   */
  function create({ log, onFeedback, onRetry, onSources, onDownload }) {
    const scroll = () => { log.scrollTop = 1e9; };

    function bubble(m) {
    const d = document.createElement('div');
    d.className = 'msg ' + (m.me ? 'me' : 'ai rim');
    const blocks = m.me ? [] : [...String(m.text || '').matchAll(/```(\w*)\n([\s\S]*?)```/g)];
    const shown = blocks.length ? String(m.text || '').replace(/```\w*\n[\s\S]*?```/g, '⟨کد در کنواس⟩') : String(m.text || '');
    const detailsBody = (m.steps || []).map(x => '<li>' + esc(x) + '</li>').join('');
    const confStr = m.me ? '' : esc(confidenceTag(m));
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
        b.type = 'button'; b.className = 'fb'; b.textContent = t;
        b.onclick = () => {
          onFeedback(m, good);
          d.querySelectorAll('.fb').forEach(x => x.disabled = true);
        };
        d.appendChild(b);
      }
    }
    if (!m.me) {
      const acts = document.createElement('div'); acts.className = 'acts';
      const add = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => fn(b); acts.appendChild(b); };
      if (m.text) add('⧉ کپی', async b => {
        try { await navigator.clipboard.writeText(m.text); b.textContent = '✓ کپی شد'; } catch { b.textContent = 'کپی نشد'; }
        setTimeout(() => { b.textContent = '⧉ کپی'; }, 1500);
      });
      if (m.ask) add('↻ دوباره', () => onRetry(m.ask));
      if (m.unknown && m.ask) {
        add('🌐 جستجو در وب', () => onRetry('وب: ' + m.ask));
        add('📚 افزودن منبع', () => onSources());
      }
      if (m.art) add('📄 باز کردن در کنواس', () => CANVAS.open(m.art));
      blocks.forEach(x => add('📄 کد', () => CANVAS.open({ title: 'کد', lang: x[1] === 'python' ? 'py' : x[1] || 'js', code: x[2] })));
      if (shown.length > 700) {
        const t = d.querySelector('.txt'); t.classList.add('fold');
        add('بیشتر ▾', b => { b.textContent = t.classList.toggle('fold') ? 'بیشتر ▾' : 'کمتر ▴'; });
        add('📖 خواندن', () => CANVAS.open({ title: 'متن', lang: 'text', code: m.text }));
      }
      if (m.transient) acts.textContent = '';
      if (acts.children.length) d.appendChild(acts);
    }
    for (const l of m.links || []) {
      if (!/^https?:\/\//.test(l.url)) continue;
      const a = document.createElement('a'); a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = '🔗 ' + l.title; a.style.cssText = 'display:block;margin-top:8px;color:inherit';
      d.appendChild(a);
    }
    if (m.dl) for (const [kind, label] of [['html', '⬇️ دانلود ترجمه'], ['both', '⬇️ دوزبانه'], ['word', '⬇️ Word']]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.onclick = () => onDownload?.(m.dl, kind);
      d.appendChild(b);
    }
    for (const n of m.pages || []) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = '📄 صفحه ' + n.toLocaleString('fa');
      b.onclick = async () => {
        b.disabled = true;
        try {
          const i = new Image(); i.src = await BOOK.image(n, m.book); i.alt = 'صفحه ' + n;
          i.style.cssText = 'display:block;width:100%;margin-top:8px;border-radius:8px';
          d.style.maxWidth = '100%'; b.after(i);
        } catch (e) { b.disabled = false; alert(e.message); }
      };
      d.appendChild(b);
    }
    log.appendChild(d); scroll();
    return d;
  }

    /** حباب موقت برای «دارم می‌خوانم…» و متن در حال تولید */
    function wait(text) {
      const el = bubble({ text, transient: true });
      el.classList.add('busy');
      const box = el.querySelector('.txt');
      return { say: t => { box.textContent = t; scroll(); }, remove: () => el.remove() };
    }

    const hero = () => { log.innerHTML = '<div class="hero"><b>سلام، چی حل کنیم؟</b>ریاضی، منطق، استدلال چندمرحله‌ای، اسناد و هرچه یادم بدهی</div>'; };
    const clearHero = () => { log.querySelector('.hero')?.remove(); };
    function render(messages) {
      log.innerHTML = '';
      if (!messages.length) return hero();
      messages.forEach(bubble);
    }

    return { bubble, wait, render, clearHero, scroll };
  }

  root.ChatView = { create, esc, md };
})(window);
