/* دستیار با اطمینان کالیبره‌شده (Logistic/Platt Multi-Factor Calibration + Brier Score)
   ۱) ریاضی دقیق  ۲) دستورهای منطقی/تجزیه/توکن  ۳) استدلال چندموتوره با ارزیابی عدم‌قطعیت و امتناع کنترل‌شده */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const get = (name, file) => node ? require(file) : root[name];
  const LOGIC = get('LOGIC', './logic-engine.js');
  const REASON = get('REASON', './reason.js');
  const FA = get('FaLogic', './fa-logic.js');
  const MATH = get('MATHX', './mathx.js');
  const CORE = get('AYLM', './engine.js');
  const TOKEN = get('FaToken', './fa-token.js');
  let last = null;

  /* ---- کالیبراسیون اطمینان (نه مبتنی بر واژگان سطحی یا ادعای داخلی موتور) ---- */
  const calState = { outcomes: [], bias: 0, temp: 1.0, maxHistory: 200 };
  const sigmoid = z => 1 / (1 + Math.exp(-Math.max(-12, Math.min(12, z))));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function calibrate(signals = {}) {
    const s = {
      solverAgreement: clamp(signals.solverAgreement ?? 0.5, 0, 1),
      engineCount: Math.max(0, signals.engineCount ?? 0),
      evidenceCoverage: clamp(signals.evidenceCoverage ?? 0, 0, 1),
      evidenceSupport: clamp(signals.evidenceSupport ?? 0, 0, 1),
      parseCompleteness: clamp(signals.parseCompleteness ?? 0.7, 0, 1),
      symbolicExact: signals.symbolicExact ? 1 : 0,
      hasProofTrace: signals.hasProofTrace ? 1 : 0,
      contradiction: signals.contradiction ? 1 : 0,
      ambiguityPenalty: clamp(signals.ambiguityPenalty ?? 0, 0, 1),
      ocrRisk: clamp(signals.ocrRisk ?? 0, 0, 1),
      domainRisk: clamp(signals.domainRisk ?? 0, 0, 1),
      isOpenWorld: signals.isOpenWorld ? 1 : 0
    };

    // ترکیب خطی ویژگی‌های عینی ← تبدیل لجستیک کالیبره‌شده با دما (Temperature Scaling)
    const rawLogit =
      -0.85
      + 1.65 * s.solverAgreement
      + 0.48 * Math.log1p(s.engineCount)
      + 1.25 * s.evidenceCoverage
      + 1.15 * s.evidenceSupport
      + 0.90 * s.parseCompleteness
      + 2.40 * s.symbolicExact
      + 0.55 * s.hasProofTrace
      - 2.60 * s.contradiction
      - 1.35 * s.ambiguityPenalty
      - 0.75 * s.ocrRisk
      - 0.95 * s.domainRisk
      - 1.10 * s.isOpenWorld
      + calState.bias;

    const p = clamp(sigmoid(rawLogit / calState.temp), 0.03, 0.99);
    const rounded = Math.round(p * 100) / 100;
    const band = rounded >= 0.85 ? 'high' : rounded >= 0.62 ? 'medium' : rounded >= 0.40 ? 'low' : 'abstain';
    const labelFa = { high: 'بالا (کالیبره‌شده)', medium: 'متوسط (نیاز به بررسی سبک)', low: 'پایین (غیرقطعی)', abstain: 'بسیار پایین (امتناع از نظر قطعی)' }[band];

    const reasons = [];
    if (s.symbolicExact) reasons.push('محاسبه/اثبات دقیق نمادین');
    if (s.engineCount > 1 && s.solverAgreement >= 0.99) reasons.push(`توافق مستقل ${s.engineCount} موتور`);
    if (s.contradiction) reasons.push('تعارض یا تناقض بین موتورها/مقدمه‌ها');
    if (s.evidenceCoverage > 0) reasons.push(`پوشش شواهد ${Math.round(s.evidenceCoverage * 100)}٪`);
    if (s.ambiguityPenalty > 0.2) reasons.push('ابهام نحوی یا معنایی');
    if (s.ocrRisk > 0.2) reasons.push('منبع مبتنی بر OCR');
    if (s.domainRisk > 0.2) reasons.push('دامنهٔ حساس');
    if (s.isOpenWorld) reasons.push('جهان باز / نتیجه غیرقطعی');

    return {
      confidence: rounded,
      percent: Math.round(rounded * 100),
      band,
      label: labelFa,
      calibrated: true,
      abstain: band === 'abstain',
      brier: brierScore(),
      factors: s,
      reasons
    };
  }

  function recordOutcome(predictedProb, actualBool) {
    const p = clamp(Number(predictedProb) || 0.5, 0, 1);
    const y = actualBool ? 1 : 0;
    calState.outcomes.push({ p, y, at: Date.now() });
    if (calState.outcomes.length > calState.maxHistory) calState.outcomes.shift();
    // گرادیان سبک بر اساس خطای کالیبراسیون (بیش‌اطمینانی ← کاهش bias، کم‌اطمینانی ← افزایش)
    if (calState.outcomes.length >= 5) {
      const meanErr = calState.outcomes.reduce((a, o) => a + (o.y - o.p), 0) / calState.outcomes.length;
      calState.bias = clamp(meanErr * 1.4, -1.2, 1.2);
    }
    return brierScore();
  }

  function brierScore() {
    if (!calState.outcomes.length) return null;
    const sum = calState.outcomes.reduce((a, o) => a + (o.p - o.y) ** 2, 0);
    return +(sum / calState.outcomes.length).toFixed(4);
  }

  function calibrationBuckets(bins = 5) {
    const out = Array.from({ length: bins }, (_, i) => ({ range: [+(i / bins).toFixed(2), +((i + 1) / bins).toFixed(2)], n: 0, meanPred: 0, meanObs: 0 }));
    for (const o of calState.outcomes) {
      const idx = Math.min(bins - 1, Math.floor(o.p * bins));
      out[idx].n++;
      out[idx].meanPred += o.p;
      out[idx].meanObs += o.y;
    }
    return out.map(b => b.n ? { ...b, meanPred: +(b.meanPred / b.n).toFixed(3), meanObs: +(b.meanObs / b.n).toFixed(3) } : b);
  }

  function expectedCalibrationError() {
    if (!calState.outcomes.length) return null;
    const n = calState.outcomes.length;
    return +calibrationBuckets().reduce((a, b) => a + (b.n / n) * Math.abs(b.meanPred - b.meanObs), 0).toFixed(4);
  }

  /* ---- موتورها و اثبات چندموتوره ---- */
  const engines = [];
  const register = (name, solve) => engines.push({ name, solve });
  register('منطق مرتبه‌اول', LOGIC.solve);
  register('بررسی حالت', REASON.solve);
  register('تجزیه‌گر نقش', q => /(فقط|تنها|مگر)/.test(q) ? null : FA.solve(q));

  const LABEL = { yes: 'بله', no: 'نه', clash: 'تناقض', open: 'نمی‌شود نتیجه گرفت' };
  function verdict(text) {
    const t = String(text).replace(/\*/g, '').trim();
    if (/^بله/.test(t)) return 'yes';
    if (/^نه[.،\s]/.test(t + ' ')) return 'no';
    if (/تناقض/.test(t.split('\n')[0])) return 'clash';
    if (/^(نمی.?شود|نمی.?دانم|از (این )?مقدمه)/.test(t)) return 'open';
    return 'other';
  }
  const isArgument = q => String(q).split(/(?<=[؟?])|[.!؛\n]+/).filter(x => x.trim()).length > 1;

  function assessAmbiguity(q) {
    try {
      const FP = get('FaParse', './fa-parse.js');
      if (!FP || !FP.parseAmbiguous) return 0;
      const amb = FP.parseAmbiguous(q);
      return amb.isAmbiguous ? Math.min(0.6, (amb.hypotheses.length - 1) * 0.2) : 0;
    } catch { return 0; }
  }

  function prove(q) {
    const results = [];
    for (const e of engines) {
      let r = null;
      try { r = e.solve(q); } catch {}
      if (r) results.push({ ...r, engine: e.name, v: verdict(r.text) });
    }
    if (!results.length) return null;
    const sure = results.filter(r => ['yes', 'no', 'clash'].includes(r.v));
    const distinctSure = new Set(sure.map(r => r.v));
    const list = results.map(r => `${r.engine}: ${LABEL[r.v] || 'پاسخ توضیحی'}`);
    const ambiguityPenalty = assessAmbiguity(q);

    if (distinctSure.size > 1) {
      const cal = calibrate({
        solverAgreement: 0,
        engineCount: sure.length,
        parseCompleteness: 0.7,
        hasProofTrace: 1,
        contradiction: 1,
        ambiguityPenalty
      });
      return {
        src: 'دستیار',
        text: 'موتورها هم‌نظر نیستند و جواب قطعی نمی‌دهم:\n' + sure.map(r => `• ${r.engine}: ${LABEL[r.v]}`).join('\n') + '\n\nجمله‌ها را ساده‌تر و جدا از هم بنویس.',
        steps: [...list, `اطمینان کالیبره‌شده: ${cal.percent}٪ (${cal.label})`],
        confidence: cal.confidence,
        calibration: cal
      };
    }

    const best = sure[0] || results[0];
    if (best.v === 'other') {
      const cal = calibrate({
        solverAgreement: 1,
        engineCount: results.length,
        parseCompleteness: 0.85,
        hasProofTrace: best.steps?.length ? 1 : 0,
        ambiguityPenalty
      });
      return { text: best.text, src: best.src, steps: best.steps, confidence: cal.confidence, calibration: cal };
    }

    const agree = sure.length;
    const isDefeasible = best.mode === 'defeasible' || best.mode === 'modal';
    const isOpen = best.v === 'open';
    const cal = calibrate({
      solverAgreement: agree ? 1 : 0.4,
      engineCount: agree || results.length,
      parseCompleteness: 0.9,
      symbolicExact: agree >= 2 && !isDefeasible && !isOpen,
      hasProofTrace: best.steps?.length ? 1 : 0,
      isOpenWorld: isOpen ? 1 : 0,
      ambiguityPenalty: ambiguityPenalty + (isDefeasible ? 0.25 : 0)
    });
    const note = !sure.length
      ? []
      : agree > 1
        ? [`✓ ${agree} موتور جدا همین نتیجه را دادند`]
        : ['فقط یک موتور نتیجهٔ قطعی داد؛ مقدمه‌ها را بازبینی کن'];
    return {
      text: best.text,
      src: best.src,
      steps: [...(best.steps || []), ...note, ...list, `اطمینان کالیبره‌شده: ${cal.percent}٪ (${cal.label})`],
      confidence: cal.confidence,
      calibration: cal
    };
  }

  function arithmetic(q) {
    const r = CORE.tryMath(q);
    if (!r) return null;
    const cal = calibrate({ symbolicExact: true, solverAgreement: 1, engineCount: 1, parseCompleteness: 1, hasProofTrace: 1 });
    return { ...r, src: 'ریاضی', confidence: cal.confidence, calibration: cal };
  }

  const argument = q => isArgument(q) && /(^|[.!؛\n؟?]\s*)(پس )?(آیا|ایا|چه کسی|چه کسانی)|نتیجه/.test(q);
  const explain = q => argument(q) ? LOGIC.solve('منطق: ' + q) : null;

  function scoreResponse(res, q, ctx = {}) {
    if (!res) return null;
    if (res.calibration?.calibrated) return res;
    const isExact = ['ریاضی', 'شمول و عدم شمول'].includes(res.src);
    const cal = calibrate({
      solverAgreement: ctx.solverAgreement ?? (res.unknown ? 0 : isExact ? 1 : 0.7),
      engineCount: ctx.engineCount ?? (res.unknown ? 0 : 1),
      evidenceCoverage: ctx.evidenceCoverage ?? res.evidence?.coverage ?? 0,
      evidenceSupport: ctx.evidenceSupport ?? res.evidence?.supportScore ?? 0,
      parseCompleteness: ctx.parseCompleteness ?? 0.8,
      symbolicExact: isExact,
      hasProofTrace: res.steps?.length ? 1 : 0,
      contradiction: res.evidence?.negationConflict ? 1 : 0,
      ambiguityPenalty: assessAmbiguity(q || ''),
      ocrRisk: ctx.ocrRisk ?? (res.src === 'کتاب' ? 0.35 : 0),
      domainRisk: ctx.domainRisk ?? (/(پزشکی|دارو|درمان|تشخیص|بیماری)/.test(q || '') ? 0.6 : 0),
      isOpenWorld: res.unknown ? 1 : 0
    });
    return { ...res, confidence: cal.confidence, calibration: cal };
  }

  function solve(q) {
    if (/^\s*(چرا|دلیلش چیه|دلیلش چیست|توضیح بده)\s*[؟?]?\s*$/.test(q) && last)
      return { text: 'دلیل پاسخ قبلی:\n' + (last.steps || []).map(x => '• ' + x).join('\n'), steps: ['بازخوانی آخرین اثبات'], src: last.src, confidence: last.confidence, calibration: last.calibration };
    const r = route(q);
    if (r && (r.src === 'ریاضی' || isArgument(q))) last = r; else if (!r) last = null;
    return r;
  }

  function route(q) {
    const tk = /^\s*(توکن|توکن‌ها|تحلیل دستوری)\s*:\s*([\s\S]+)$/.exec(q);
    if (tk) {
      const cal = calibrate({ symbolicExact: true, solverAgreement: 1, engineCount: 1, parseCompleteness: 1, hasProofTrace: 1 });
      return { text: TOKEN.table(tk[2]), steps: ['یکدست‌سازی متن', 'جدا کردن واژه، عدد و نشانه', 'تعیین نقش و ریشه (قاعده‌محور)'], src: 'دستور زبان', confidence: cal.confidence, calibration: cal };
    }
    const math = MATH.solve(q);
    if (math) {
      const cal = calibrate({ symbolicExact: true, solverAgreement: 1, engineCount: 1, parseCompleteness: 1, hasProofTrace: 1 });
      return { ...math, confidence: cal.confidence, calibration: cal };
    }
    const ar = arithmetic(q);
    if (ar) return ar;
    const cmd = /^\s*(به منطق|تبدیل به منطق|منطق|تجزیه(?: کن)?)\s*:\s*[\s\S]+$/.exec(q);
    if (cmd) {
      const res = (!cmd[1].startsWith('تجزیه') && LOGIC.solve(q)) || FA.chat(q);
      return scoreResponse(res, q);
    }
    return isArgument(q) ? prove(q) : null;
  }

  const api = {
    solve, explain, argument, prove, register, verdict, engines,
    calibrate, scoreResponse, recordOutcome, brierScore, expectedCalibrationError, calibrationBuckets
  };
  if (node) module.exports = api; else root.ASSISTANT = api;
})(typeof window !== 'undefined' ? window : globalThis);
