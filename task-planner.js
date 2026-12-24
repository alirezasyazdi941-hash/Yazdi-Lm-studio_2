/* برنامه‌ریز وظیفه (Task Planner): تشخیص درخواست چندنیتی، شکستن به وظایف، استخراج وابستگی‌ها (DAG) و برنامه‌ریزی موجی */
(function (root) {
  function create({ router, planner } = {}) {
    const R = router || root.ROUTER || (typeof require === 'function' ? (() => { try { return require('./router.js'); } catch { return null; } })() : null);
    const P = planner || root.PLANNER || (typeof require === 'function' ? (() => { try { return require('./planner.js'); } catch { return null; } })() : null);

    function plan(q) {
      if (R?.decompose) {
        const tasks = R.decompose(q);
        if (tasks.length >= 2) {
          const dag = R.buildDAG(tasks);
          return { multiIntent: true, query: q, tasks: dag.tasks, waves: dag.waves, edges: dag.edges };
        }
      }
      if (P?.plan) {
        const legacy = P.plan(q);
        if (legacy.length >= 3) {
          return { multiIntent: true, query: q, tasks: legacy, waves: legacy.map(t => [t.id]), edges: legacy.flatMap(t => t.deps.map(d => ({ from: d, to: t.id }))) };
        }
      }
      return { multiIntent: false, query: q, tasks: [], waves: [], edges: [] };
    }

    function shouldPlan(q) {
      if (!q || String(q).trim().length < 15) return false;
      // دستورهای صریح کوتاه را به مسیر اختصاصی بسپار
      if (/^\s*(کد:|وب:|بخوان:|دستور:|ویرایش:|توکن:|پاکسازی:|منطق:|تجزیه:|متضاد:|هم ?معنی|یاد ?بگیر|ابزار ?بساز)/.test(q)) return false;
      return plan(q).multiIntent;
    }

    function formatPlan(p) {
      if (!p?.tasks?.length) return 'برنامه‌ای ساخته نشد.';
      return p.tasks.map((t, i) => `${i + 1}. ${t.name || t.id}${t.deps?.length ? ' ← ' + t.deps.join('، ') : ' (مستقل)'}`).join('\n');
    }

    return { plan, shouldPlan, formatPlan };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TaskPlanner = api;
})(typeof window !== 'undefined' ? window : globalThis);
