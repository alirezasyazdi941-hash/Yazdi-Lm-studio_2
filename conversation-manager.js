/* مدیر گفتگو (Conversation Manager): تاریخچهٔ نوبت‌ها، ارجاع/هم‌مرجعی، خلاصهٔ چرخشی برای کانتکست بلند و ثبت در حافظه */
(function (root) {
  function create({ memory, storage, hyb, maxMessages = 200 } = {}) {
    const key = 'aylm.chat';
    const load = () => {
      try { return storage ? (JSON.parse(storage.getItem(key)) || []) : []; } catch { return []; }
    };
    const persist = arr => {
      try { if (storage) storage.setItem(key, JSON.stringify(arr.slice(-maxMessages))); } catch {}
    };

    let messages = load();
    let activeContext = null; // آخرین سند/صفحهٔ پیوست یا وب

    function getMessages() { return messages; }
    function getActiveContext() { return activeContext; }
    function setActiveContext(ctx) { activeContext = ctx; }

    function addUser(text, extra = {}) {
      const msg = { me: 1, text, at: Date.now(), ...extra };
      const H = hyb || root.HYB;
      let resolved = text;
      let followed = false;
      if (H?.follow && !extra.att) {
        const next = H.follow(text, messages);
        if (next && next !== text && next !== String(text).trim().replace(/\u200c/g, ' ')) {
          msg.q = resolved = next;
          followed = true;
        }
      }
      messages.push(msg);
      if (messages.length > maxMessages) messages = messages.slice(-maxMessages);
      persist(messages);
      if (memory?.add) memory.add('conversation', { role: 'user', q: resolved, raw: text, followed });
      return { msg, resolved, followed };
    }

    function addAssistant(reply, extra = {}) {
      const msg = {
        text: reply.text || '',
        steps: reply.steps,
        src: reply.src,
        fb: reply.fb,
        pages: reply.pages,
        art: reply.art,
        confidence: reply.confidence,
        calibration: reply.calibration,
        evidence: reply.evidence,
        plan: reply.plan,
        contextInfo: reply.contextInfo,
        at: Date.now(),
        ...extra
      };
      messages.push(msg);
      if (messages.length > maxMessages) messages = messages.slice(-maxMessages);
      persist(messages);
      if (memory?.add) {
        memory.add('conversation', { role: 'assistant', src: msg.src, text: msg.text.slice(0, 300), confidence: msg.confidence });
      }
      return msg;
    }

    // خلاصهٔ فشرده از گفتگوهای قدیمی‌تر برای بسته‌بندی در کانتکست بلند (>384)
    function rollingSummary(maxChars = 600) {
      if (messages.length <= 6) return '';
      const older = messages.slice(0, -6).slice(-12);
      const parts = older.map(m => (m.me ? 'کاربر: ' : 'دستیار: ') + String(m.text || '').replace(/\s+/g, ' ').slice(0, 90));
      const out = parts.join(' | ');
      return out.length > maxChars ? out.slice(-maxChars) : out;
    }

    function recentTurns(count = 12) {
      return messages.slice(-count).map(m => ({ role: m.me ? 'user' : 'assistant', content: String(m.text || '') }));
    }

    function reset() {
      messages = [];
      activeContext = null;
      persist(messages);
    }

    return {
      getMessages, getActiveContext, setActiveContext,
      addUser, addAssistant, rollingSummary, recentTurns, reset
    };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ConversationManager = api;
})(typeof window !== 'undefined' ? window : globalThis);
