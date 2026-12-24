/* مدیر گفتگو: حل‌کننده‌های دقیق به ترتیب اجرا و نتیجه در حافظه ثبت می‌شود */
(function (root) {
  function create({ solvers, memory }) {
    function handle(q, context) {
      memory.add('conversation', { q });
      for (const [name, solve] of solvers) {
        let r = null; try { r = solve(q, context); } catch (e) { memory.add('episodic', { q, name, error: e.message }); }
        if (r) { memory.add('episodic', { q, name }); return r; }
      }
      return null;
    }
    return { handle };
  }
  if (typeof module !== 'undefined') module.exports = { create }; else root.CONVERSATION = { create };
})(this);
