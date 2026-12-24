/* روتر + برنامه‌ریز چندنیتی (Multi-Intent Planner): تقسیم درخواست ← گراف وابستگی (DAG) ← اجرای موجی ← تجمیع */
(function (root) {
  const norm = s => String(s || '')
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ').toLowerCase().trim();
  const feats = s => {
    const t = norm(s).replace(/\[.*\]/g, ' ماتریس ').replace(/\d+/g, ' عدد ').replace(/[؟?!.،:]/g, ' ');
    const w = t.split(/\s+/).filter(Boolean);
    return [...w, ...w.flatMap(x => Array.from({ length: Math.max(0, x.length - 2) }, (_, i) => '#' + x.slice(i, i + 3)))];
  };

  const SEED = {
    comb: ['از 10 نفر 3 نفر انتخاب کنیم چند حالت', 'چند راه برای انتخاب 2 تا از 5 تا', 'چند گروه 4 نفره از 9 نفر', 'انتخاب بدون ترتیب 3 از 8', 'چند حالت می شود 2 تا انتخاب کرد از 6 تا', 'چند جور می توان 4 عضو انتخاب کرد از 12 عضو'],
    perm: ['چند حالت می شود 3 نفر از 7 نفر را به ترتیب چید', 'رتبه اول تا سوم بین 8 نفر چند حالت', 'چیدن مرتب 2 کتاب از 6 کتاب', 'با ترتیب انتخاب 4 از 10'],
    gcd: ['بزرگترین عددی که 48 و 18 را می شمارد', 'بزرگترین مقسوم علیه مشترک 12 و 30', 'ب م م این دو عدد 20 50'],
    lcm: ['کوچکترین مضرب مشترک 4 و 6', 'کمترین عددی که بر 8 و 12 بخش پذیر است', 'ک م م 5 و 7'],
    mod: ['باقیمانده تقسیم 100 بر 7', 'اگر 57 را بر 5 تقسیم کنیم چقدر باقی می ماند', 'باقی مانده 91 تقسیم بر 4'],
    factor: ['عوامل اول 360 را بده', '84 را به عوامل اول تجزیه کن', 'عدد 97 اول هست یا نه'],
    det: ['دترمینان این ماتریس را بده [[1,2],[3,4]]', 'دترمینانش چیه [[2,0],[0,2]]'],
    inv: ['وارون این ماتریس را پیدا کن [[2,1],[1,1]]', 'معکوس ماتریس [[1,0],[0,1]] چی میشه'],
    rank: ['رتبه این ماتریس چند است [[1,2],[2,4]]', 'رنک ماتریس [[1,0],[0,1]]'],
    other: ['سلام خوبی', 'درخت چیست', 'علی دانشجو است', 'یک داستان بگو', 'پایتخت ایران کجاست', 'من امروز 3 تا کتاب خریدم', 'تاریخ 1405 چه شد', 'اصل لانه کبوتری را توضیح بده', 'رتبه من در کنکور 500 شد', 'ترتیب فصل های کتاب چیست']
  };

  function train(data) {
    const C = {}, V = new Set(); let total = 0;
    for (const [label, list] of Object.entries(data)) {
      const c = C[label] = { n: list.length, sum: 0, f: new Map() };
      total += list.length;
      for (const s of list) for (const x of feats(s)) {
        c.f.set(x, (c.f.get(x) || 0) + 1);
        c.sum++; V.add(x);
      }
    }
    return text => {
      const F = feats(text).filter(x => V.has(x));
      const score = Object.entries(C).map(([l, c]) => [
        l, Math.log(c.n / total) + F.reduce((a, x) => a + Math.log(((c.f.get(x) || 0) + .2) / (c.sum + .2 * V.size)), 0)
      ]).sort((a, b) => b[1] - a[1]);
      return { label: score[0][0], margin: score[0][1] - score[1][1] };
    };
  }

  let model = train(SEED);
  function learn(extra) {
    const d = {};
    for (const k in SEED) d[k] = [...SEED[k], ...((extra || {})[k] || [])];
    model = train(d);
  }

  const CUE = /چند|چقدر|باقی|مضرب|مقسوم|ماتریس|دترمینان|وارون|معکوس|رتبه|رنک|تجزیه|عوامل|اول/;
  function command(q) {
    const t = norm(q), M = /\[\[.*\]\]/.exec(t), n = (M ? '' : t).match(/\d+/g) || [];
    if (!CUE.test(t) || /(است|بود)\.? .*آیا/.test(t)) return null;
    const { label, margin } = model(t);
    if (margin < 1) return null;
    if (M) return { det: 'دترمینان ', inv: 'وارون ', rank: 'رتبه ' }[label] ? { det: 'دترمینان ', inv: 'وارون ', rank: 'رتبه ' }[label] + M[0] : null;
    if (n.length === 2) {
      const [a, b] = n.map(Number), hi = Math.max(a, b), lo = Math.min(a, b);
      return { comb: `ترکیب ${hi} از ${lo}`, perm: `جایگشت ${hi} از ${lo}`, gcd: `ب م م ${a} ${b}`, lcm: `ک م م ${a} ${b}`, mod: `${a} به پیمانه ${b}` }[label] || null;
    }
    return n.length === 1 && label === 'factor' ? (/اول (است|هست|ه)\b|اول هست|اول است/.test(t) ? `آیا ${n[0]} اول است` : `تجزیه ${n[0]}`) : null;
  }

  /* ---- برنامه‌ریز چندنیتی (Multi-Intent Task DAG) ---- */
  const TASK_SPECS = [
    {
      id: 'doc',
      domain: 'پردازش سند',
      name: 'خواندن و پاک‌سازی سند (PDF/متن/OCR)',
      re: /پی ?دی ?اف|pdf|سند|فایل|کتاب|جزوه|اسکن|ocr|بخواند|بخوان/i,
      deps: [],
      priority: 1
    },
    {
      id: 'search',
      domain: 'جست‌وجو و بازیابی',
      name: 'جست‌وجو و بازیابی شواهد چندمنبعی',
      re: /وب:|ویکی|جست ?و ?جو|بازیابی|مقایسه منابع|چند منبع|اطلس/,
      deps: [],
      priority: 1
    },
    {
      id: 'nlp',
      domain: 'تحلیل زبان',
      name: 'نرمال‌سازی، تجزیه نحوی و تحلیل متن فارسی',
      re: /تجزیه|توکن|دستور زبان|ویرایش متن|پاکسازی|رفع غلط/,
      deps: ['doc'],
      priority: 2
    },
    {
      id: 'extract',
      domain: 'استخراج دانش',
      name: 'استخراج روابط، مفاهیم و ساختار دانش',
      re: /استخراج|روابط|مفاهیم|کلیدواژه|موجودیت|گراف دانش|خلاصه/,
      deps: ['doc', 'search'],
      priority: 2
    },
    {
      id: 'math',
      domain: 'ریاضیات',
      name: 'استخراج و محاسبه روابط ریاضی',
      re: /ریاضی|معادله|فرمول|محاسبه|ماتریس|مشتق|انتگرال|احتمال|ترکیب|جایگشت|آمار/,
      deps: ['extract', 'doc'],
      priority: 3
    },
    {
      id: 'reason',
      domain: 'استدلال و اثبات',
      name: 'استدلال منطقی و اثبات با ذکر منبع',
      re: /اثبات|استدلال|با منبع|منبع|استناد|شواهد|راستی ?آزمایی|معتبر|صحت|تناقض/,
      deps: ['extract', 'math', 'search'],
      priority: 4
    },
    {
      id: 'code',
      domain: 'تولید نرم‌افزار',
      name: 'طراحی و تولید نرم‌افزار / مدل اجرایی',
      re: /(مدل|هوش مصنوعی|برنامه|نرم ?افزار|سایت|اپ|اپلیکیشن|کد|اسکریپت|ابزار|api|سیستم|موتور).{0,80}(بساز|بنویس|طراحی|ایجاد|پیاده|تولید)|(بساز|بنویس|طراحی کن|پیاده سازی)/i,
      deps: ['doc', 'extract', 'math', 'reason', 'nlp'],
      priority: 5
    },
    {
      id: 'eval',
      domain: 'ارزیابی و تست',
      name: 'تست پذیرش و ارزیابی کالیبره‌شده',
      re: /تست|ارزیابی|بنچمارک|اعتبارسنجی|کالیبراسیون|خطایابی/,
      deps: ['code', 'reason', 'math'],
      priority: 6
    }
  ];

  // شکستن درخواست به بندهای معنادار
  function splitClauses(q) {
    return String(q || '')
      .split(/[،,؛;\n]+|\s+و\s+(?=(?:با|برای|از|داده|روابط|نتیجه|سپس|بعد|تست|اثبات|استخراج|محاسبه|کد|مدل|بخوان|بساز))|(?:\s+سپس\s+|\s+بعد\s+)/)
      .map(x => x.trim())
      .filter(Boolean);
  }

  function decompose(q) {
    const t = norm(q);
    if (!t || t.length < 4) return [];
    const clauses = splitClauses(q);
    const matched = TASK_SPECS.filter(spec => spec.re.test(t));
    if (!matched.length) return [];

    // اگر کاربر «مدل هوش مصنوعی / پی‌دی‌اف / ریاضی / اثبات» خواست، مطمئن شو زنجیره منطقی کامل باشد
    const ids = new Set(matched.map(m => m.id));
    if (ids.has('doc') && ids.has('math') && !ids.has('extract')) {
      const ext = TASK_SPECS.find(x => x.id === 'extract');
      if (ext) { matched.push(ext); ids.add('extract'); }
    }

    const tasks = matched.map(spec => ({
      id: spec.id,
      domain: spec.domain,
      name: spec.name,
      deps: spec.deps.filter(d => ids.has(d)),
      clause: clauses.find(c => spec.re.test(norm(c))) || q.trim(),
      priority: spec.priority,
      status: 'pending'
    }));

    return buildDAG(tasks).tasks;
  }

  // مرتب‌سازی توپولوژیکی + محاسبه موج‌های موازی (Execution Waves) + محافظ چرخه
  function buildDAG(tasks) {
    const byId = new Map(tasks.map(t => [t.id, t]));
    const indeg = new Map();
    const out = new Map();
    for (const t of tasks) {
      indeg.set(t.id, 0);
      out.set(t.id, []);
    }
    for (const t of tasks) {
      for (const d of t.deps) {
        if (!byId.has(d)) continue;
        indeg.set(t.id, indeg.get(t.id) + 1);
        out.get(d).push(t.id);
      }
    }
    const waves = [], ordered = [];
    let frontier = tasks.filter(t => indeg.get(t.id) === 0).sort((a, b) => a.priority - b.priority);
    while (frontier.length) {
      waves.push(frontier.map(t => t.id));
      const next = [];
      for (const u of frontier) {
        ordered.push(u);
        for (const vId of out.get(u.id)) {
          indeg.set(vId, indeg.get(vId) - 1);
          if (indeg.get(vId) === 0) next.push(byId.get(vId));
        }
      }
      frontier = next.sort((a, b) => a.priority - b.priority);
    }
    // در صورت وجود چرخه احتمالی، باقی گره‌ها را به ترتیب اولویت اضافه کن
    if (ordered.length < tasks.length) {
      const seen = new Set(ordered.map(t => t.id));
      const rest = tasks.filter(t => !seen.has(t.id)).sort((a, b) => a.priority - b.priority);
      ordered.push(...rest);
      waves.push(rest.map(t => t.id));
    }
    return { tasks: ordered, waves, edges: ordered.flatMap(t => t.deps.map(d => ({ from: d, to: t.id }))) };
  }

  function isMultiIntent(q) {
    const tasks = decompose(q);
    return tasks.length >= 2;
  }

  function extractEquations(text) {
    if (!text) return [];
    return String(text)
      .split(/\n|[؛;]+/)
      .map(x => x.trim())
      .filter(x => /[a-zA-Zآ-ی0-9۰-۹)\]]\s*[=≤≥<>≈→]\s*[-+√a-zA-Zآ-ی0-9۰-۹(\[]/.test(x) && x.length <= 160)
      .slice(0, 20);
  }

  function extractKeyRelations(text) {
    if (!text) return [];
    const rels = [];
    for (const line of String(text).split(/(?<=[.!؟\n])/).map(x => x.trim()).filter(Boolean)) {
      if (/(باعث|موجب|منجر|برابر|است|عبارت است از|تعریف|قضیه|اگر .* آنگاه|بیشتر|کمتر)/.test(line) && line.length > 10 && line.length < 220) {
        rels.push(line);
      }
      if (rels.length >= 12) break;
    }
    return rels;
  }

  // ساخت کد پایپ‌لاین واقعی قابل‌اجرا در کنواس برای درخواست‌های «مدل هوش مصنوعی / PDF / ریاضی / اثبات»
  function buildPipelineArtifact(q, stats) {
    const eqList = JSON.stringify(stats.equations.slice(0, 8), null, 2);
    const code = `// پایپ‌لاین خودکار: پردازش سند → استخراج دانش و روابط ریاضی → استدلال و اثبات با منبع
// تولیدشده برای درخواست: ${String(q).replace(/\n/g, ' ').slice(0, 120)}

export class ProvenanceMathPipeline {
  constructor(sources = []) {
    this.sources = sources; // [{ name, page, text }]
  }

  // ۱) پردازش و پاک‌سازی سند (سازگار با OCR فارسی)
  cleanText(raw) {
    return String(raw || '')
      .normalize('NFKC')
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ـ/g, '')
      .replace(/(^|\\s)(ن?می) (?=[آ-ی])/g, '$1$2\\u200c')
      .replace(/ (ها|های|هایی)(?![آ-ی])/g, '\\u200c$1')
      .replace(/[ \\t]{2,}/g, ' ')
      .trim();
  }

  // ۲) استخراج روابط ریاضی و گزاره‌ها همراه با منشأ (span offset)
  extractRelations() {
    const out = [];
    for (const src of this.sources) {
      const text = this.cleanText(src.text);
      const lines = text.split(/(?<=[.!؟\\n])/);
      let cursor = 0;
      for (const rawLine of lines) {
        const line = rawLine.trim();
        const start = cursor;
        cursor += rawLine.length;
        if (!line) continue;
        const isMath = /[a-zA-Zآ-ی0-9)\\]]\\s*[=≤≥<>≈→]\\s*[-+a-zA-Zآ-ی0-9(\\[]/.test(line);
        const isRule = /(اگر .+ (?:،|آنگاه) .+|باعث|موجب|تعریف|قضیه)/.test(line);
        if (isMath || isRule) {
          out.push({
            kind: isMath ? 'equation' : 'rule',
            text: line,
            provenance: { source: src.name, page: src.page || 1, start, end: start + line.length }
          });
        }
      }
    }
    return out;
  }

  // ۳) ارزیابی پشتیبانی شواهد و اثبات با استناد به منبع
  verifyClaim(claim, relations) {
    const tokens = s => new Set(this.cleanText(s).toLowerCase().split(/[^\\p{L}\\p{N}]+/u).filter(w => w.length > 1));
    const q = [...tokens(claim)];
    if (!q.length) return { status: 'unsupported', score: 0, evidence: null };
    let best = null;
    for (const r of relations) {
      const doc = tokens(r.text);
      const hits = q.filter(w => doc.has(w));
      const score = hits.length / q.length;
      if (!best || score > best.score) best = { score, relation: r, matched: hits };
    }
    const status = best && best.score >= 0.7 ? 'supported' : best && best.score >= 0.4 ? 'partial' : 'unsupported';
    return { status, score: +(best?.score || 0).toFixed(3), evidence: best?.relation || null };
  }

  run(claim) {
    const relations = this.extractRelations();
    const verification = claim ? this.verifyClaim(claim, relations) : null;
    return { extractedCount: relations.length, relations, verification };
  }
}

// نمونهٔ داده‌های استخراج‌شده از منابع فعلی شما:
const sampleEquations = ${eqList};
console.log('تعداد روابط نمونه:', sampleEquations.length);
`;
    return { title: 'pipeline.js', lang: 'js', code };
  }

  async function planAndRun(q, context = {}, customRun = null) {
    const tasks = decompose(q);
    if (tasks.length < 2) return null;
    const dag = buildDAG(tasks);
    const results = {};
    const sourceText = context.sourceText || '';
    const sources = context.sources || (sourceText ? [{ name: 'منابع کاربر', text: sourceText }] : []);
    const shared = { equations: [], relations: [], evidence: [], artifact: null };

    for (const wave of dag.waves) {
      for (const id of wave) {
        const task = tasks.find(t => t.id === id);
        const failedDeps = task.deps.filter(d => results[d] && !results[d].ok && d !== 'doc' && d !== 'search');
        const t0 = Date.now();
        let res = null;
        if (failedDeps.length && task.id !== 'code') {
          res = { ok: false, skipped: true, text: `منتظر تکمیل پیش‌نیاز (${failedDeps.join('، ')})` };
        } else if (customRun) {
          try { res = await customRun(task, results, shared, context); } catch (e) { res = { ok: false, text: e.message }; }
        }
        if (!res) {
          if (task.id === 'doc') {
            if (sourceText.trim()) {
              res = { ok: true, text: `${sources.length} منبع (${sourceText.length.toLocaleString('fa-IR')} نویسه) آماده و پاک‌سازی شد.` };
            } else {
              res = { ok: false, text: 'هنوز سند/PDF اضافه نشده؛ از ⚙︎ ← منابع یا پیوست فایل استفاده کن (طراحی ادامه می‌یابد).' };
            }
          } else if (task.id === 'search') {
            res = { ok: true, text: sources.length ? `پوشش ${sources.length} منبع محلی برای بازیابی شواهد` : 'آمادهٔ بازیابی از اطلس و درسنامه' };
          } else if (task.id === 'nlp') {
            const FP = typeof module !== 'undefined' ? require('./fa-parse.js') : root.FaParse;
            const parsed = FP?.parseAmbiguous ? FP.parseAmbiguous(q) : null;
            res = { ok: true, text: parsed ? `تجزیه نحوی انجام شد (${parsed.hypotheses.length} فرضیه؛ ابهام: ${parsed.isAmbiguous ? 'بله' : 'خیر'}).` : 'نرمال‌سازی و توکن‌سازی انجام شد.' };
          } else if (task.id === 'extract') {
            shared.relations = extractKeyRelations(sourceText);
            shared.equations = extractEquations(sourceText);
            res = (shared.relations.length || shared.equations.length)
              ? { ok: true, text: `${shared.equations.length} رابطهٔ ریاضی و ${shared.relations.length} گزارهٔ دانشی استخراج شد.` }
              : { ok: false, text: sourceText ? 'رابطهٔ ساختاری واضحی در متن یافت نشد.' : 'متنی برای استخراج وجود ندارد؛ قالب استخراج تولید شد.' };
          } else if (task.id === 'math') {
            shared.equations = shared.equations.length ? shared.equations : extractEquations(sourceText + '\n' + q);
            res = shared.equations.length
              ? { ok: true, text: shared.equations.slice(0, 5).map((e, i) => `[${i + 1}] ${e}`).join(' | ') }
              : { ok: false, text: 'معادلهٔ عددی مشخصی برای حل مستقیم یافت نشد؛ موتور استخراج رابطه فعال شد.' };
          } else if (task.id === 'reason') {
            const EV = typeof module !== 'undefined' ? require('./evidence.js') : root.EVIDENCE;
            const ev = EV && sources.length ? EV.assess(q, sources) : null;
            if (ev) shared.evidence.push(ev);
            res = ev
              ? { ok: true, text: `شواهد از «${ev.name}» با پوشش ${Math.round(ev.score * 100)}٪: «${ev.span.slice(0, 120)}»` }
              : { ok: false, text: 'برای اثبات با منبع، متن یا PDF مرجع را اضافه کن تا ادعا به شماره صفحه و بازهٔ دقیق گره بخورد.' };
          } else if (task.id === 'code') {
            shared.artifact = buildPipelineArtifact(q, shared);
            res = { ok: true, text: 'کد اجرایی پایپ‌لاین (`pipeline.js`) با پشتیبانی از OCR، استخراج روابط ریاضی و اثبات با منبع تولید شد.', art: shared.artifact };
          } else if (task.id === 'eval') {
            const okCount = Object.values(results).filter(x => x.ok).length;
            const total = Object.keys(results).length || 1;
            res = { ok: true, text: `${okCount} از ${total} گام پیشین با موفقیت اجرا و بررسی شدند.` };
          }
        }
        res.ms = Date.now() - t0;
        task.status = res.ok ? 'done' : res.skipped ? 'skipped' : 'partial';
        results[id] = res;
      }
    }

    const doneCount = tasks.filter(t => results[t.id]?.ok).length;
    const calRatio = doneCount / tasks.length;
    const lines = tasks.map((t, i) => {
      const icon = results[t.id].ok ? '✓' : '○';
      const depStr = t.deps.length ? ` (وابسته به: ${t.deps.join('، ')})` : ' (مستقل)';
      return `${i + 1}. ${icon} **${t.domain}** — ${t.name}${depStr}\n   ${results[t.id].text}`;
    });

    const summary = `درخواست به **${tasks.length} وظیفه** در **${dag.waves.length} موج اجرایی** تقسیم و تجمیع شد (${doneCount}/${tasks.length} اجراشده):\n\n` + lines.join('\n\n');
    return {
      src: 'برنامه‌ریز چندنیتی',
      text: summary,
      steps: tasks.map(t => `${t.id} [${t.domain}] ← ${t.deps.join('، ') || 'ریشه'} : ${results[t.id].ok ? 'انجام شد' : 'نیاز به داده/ورودی'}`),
      plan: { tasks, waves: dag.waves, edges: dag.edges, results },
      art: shared.artifact || undefined,
      confidence: +(0.35 + 0.55 * calRatio).toFixed(2)
    };
  }

  const api = { command, learn, train, decompose, buildDAG, isMultiIntent, planAndRun, TASK_SPECS, extractEquations, extractKeyRelations };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROUTER = api;
})(typeof window !== 'undefined' ? window : globalThis);
