/* اجراکننده عامل (Agent Executor): اجرای برنامه‌های چندنیتی و مسیرهای حل‌کننده، پایش شواهد/اطمینان و ثبت در حافظه‌های رویدادی و ابزارها */
(function (root) {
  function create({ memory, taskPlanner, router, assistant } = {}) {
    const R = router || root.ROUTER || (typeof require === 'function' ? (() => { try { return require('./router.js'); } catch { return null; } })() : null);
    const AS = assistant || root.ASSISTANT || (typeof require === 'function' ? (() => { try { return require('./assistant.js'); } catch { return null; } })() : null);

    async function runPlan(q, context = {}, customTaskRunner = null) {
      if (!R?.planAndRun) return null;
      const t0 = Date.now();
      const res = await R.planAndRun(q, context, customTaskRunner);
      const ms = Date.now() - t0;
      if (res) {
        if (AS?.scoreResponse) {
          const scored = AS.scoreResponse(res, q, {
            evidenceCoverage: res.plan?.results?.reason?.ok ? 0.75 : 0.25,
            evidenceSupport: res.plan?.results?.reason?.ok ? 0.72 : 0.3,
            solverAgreement: res.plan ? (res.plan.tasks.filter(t => res.plan.results[t.id]?.ok).length / Math.max(1, res.plan.tasks.length)) : 0.5
          });
          res.confidence = scored.confidence;
          res.calibration = scored.calibration;
        }
        if (memory?.recordTool) memory.recordTool('multi-intent-planner', true, ms, `${res.plan?.tasks?.length || 0} tasks`);
        if (memory?.recordEvent) {
          memory.recordEvent('plan_executed', {
            q: String(q).slice(0, 120),
            tasks: res.plan?.tasks?.map(t => ({ id: t.id, status: t.status })) || [],
            ms,
            confidence: res.confidence
          });
        }
      }
      return res;
    }

    async function runSolvers(q, solvers, context = {}) {
      for (const [name, fn] of solvers) {
        const t0 = Date.now();
        try {
          const r = await fn(q, context);
          const ms = Date.now() - t0;
          if (r) {
            if (memory?.recordTool) memory.recordTool(name, true, ms);
            if (memory?.recordEvent) memory.recordEvent('solver_hit', { solver: name, q: String(q).slice(0, 100), ms, src: r.src });
            return AS?.scoreResponse ? AS.scoreResponse(r, q) : r;
          }
        } catch (e) {
          const ms = Date.now() - t0;
          if (memory?.recordTool) memory.recordTool(name, false, ms, e.message);
          if (memory?.recordEvent) memory.recordEvent('solver_error', { solver: name, error: e.message, ms });
        }
      }
      return null;
    }

    async function execute(q, { solvers = [], context = {}, customTaskRunner = null } = {}) {
      if (taskPlanner?.shouldPlan?.(q)) {
        const planned = await runPlan(q, context, customTaskRunner);
        if (planned) return planned;
      }
      return runSolvers(q, solvers, context);
    }

    return { execute, runPlan, runSolvers };
  }

  const api = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AgentExecutor = api;
})(typeof window !== 'undefined' ? window : globalThis);
