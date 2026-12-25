/* پاسخ از روی کتاب بارگذاری‌شده، و پیام پیشرفت خواندن آن */
(function (root) {
  function create({ view, conversation, models }) {
    function say() {
      let box = null;
      return t => {
        if (!box?.isConnected) box = view.bubble({ text: t, transient: true });
        else box.querySelector('.txt').textContent = t;
      };
    }

  async function answer(q) {
    await BOOK.ready;
    const hit = BOOK.answer(q);
    if (!hit) return null;
    const { hits, ...r } = hit;
    const st = models.getStatus();
    if (st.hasRemote) {
      try {
        const budgetChars = Math.min(8000, models.getContextBudget() * 3);
        const prompt = 'فقط بر پایه‌ی این صفحه‌های کتاب جواب بده، مرحله‌به‌مرحله توضیح بده و شماره‌ی صفحه را بگو. اگر جواب در آن‌ها نیست، صریح بگو.\n\n'
          + hits.map(h => 'صفحه ' + h.n + ':\n' + h.text.slice(0, Math.floor(budgetChars / Math.max(1, hits.length)))).join('\n\n')
          + '\n\nپرسش: ' + q;
        const payload = st.hasVision ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: await BOOK.image(hits[0].n, r.book) } }] : prompt;
        const big = await models.generateRemote(payload, conversation.recentTurns(10));
        return { ...r, text: big.text, src: 'کتاب + ' + st.cfg.model };
      } catch (e) { r.steps.push('مدل بزرگ در دسترس نبود: ' + e.message); }
    }
    return r;
  }

    return { answer, say };
  }

  root.ChatBook = { create };
})(window);
