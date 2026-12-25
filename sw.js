/* Alireza Yazdi LM — کار آفلاین. بعد از هر تغییر، VERSION را یک عدد بالا ببر. */
const VERSION = 'aylm-v20.0';
const FILES = [
 "./",
 "agent-executor.js",
 "agents.js",
 "alireza-yazdi-mini.bin",
 "alireza-yazdi-mini.json",
 "app.js",
 "idb-store.js",
 "memory-samples.js",
 "apple-touch-icon.png",
 "assistant.js",
 "atlas-data.js",
 "attach.js",
 "bm25.js",
 "book.js",
 "canvas.js",
 "chunks.js",
 "quality.js",
 "brain-intent.js",
 "brain.js",
 "expert-core.js",
 "expert-lang.js",
 "translator.js",
 "tone.js",
 "nader-lex.json",
 "brain-setup.js",
 "lex-fa-en.json",
 "lex-fa-syn.json",
 "lex-fa-ant.json",
 "lang-fa.json",
 "lang-en.json",
 "chat-intents.js",
 "chat-view.js",
 "chat-book.js",
 "doc-translate.js",
 "chat-files.js",
 "chat-steps.js",
 "chat-controller.js",
 "chat-chips.js",
 "chat-settings.js",
 "coder-fix.js",
 "coder-lib.js",
 "coder-projects.js",
 "coder-site.js",
 "coder.js",
 "conversation-manager.js",
 "conversation.js",
 "editor.js",
 "engine.js",
 "evidence.js",
 "exam-solvers.js",
 "exam.js",
 "fa-lex.js",
 "fa-logic.js",
 "fa-parse.js",
 "fa-token.js",
 "grammar.js",
 "hybrid.js",
 "icon-192.png",
 "icon-512.png",
 "icon-maskable-512.png",
 "index.html",
 "knowledge.js",
 "lab.js",
 "learn.js",
 "llm-worker.js",
 "logic-cond.js",
 "logic-engine.js",
 "logic-form.js",
 "logic-lex.js",
 "logic-parse.js",
 "logic-solve.js",
 "manifest.webmanifest",
 "math-notes.json",
 "mathx.js",
 "memory-manager.js",
 "memory.js",
 "model-manager.js",
 "neurosym.js",
 "norm.js",
 "planner.js",
 "pwa.js",
 "reason.js",
 "router.js",
 "scales.js",
 "semantic.js",
 "skills.js",
 "sources-ui.js",
 "sources.js",
 "style.css",
 "task-planner.js",
 "tokenizer.js",
 "web.js",
 "wordmath.js"
];
const CDN = 'https://cdn.jsdelivr.net/';
const MODEL = /alireza-yazdi-mini\.(bin|json)$/;

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('aylm-v') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

async function handle(req) {
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  const cache = await caches.open(own ? VERSION : 'aylm-cdn');
  const hit = () => cache.match(req, { ignoreSearch: own });
  // مدل و کتابخانه‌های نسخه‌دار: اول حافظه
  if (!own || MODEL.test(url.pathname)) {
    const c = await hit();
    if (c) return c;
    const r = await fetch(req);
    if (r.ok) await cache.put(req, r.clone());
    return r;
  }
  // کد برنامه: اول شبکه، اگر نبود یا کند بود حافظه
  const net = fetch(req.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await cache.put(url.origin + url.pathname, r.clone());
    return r;
  });
  const slow = new Promise(res => setTimeout(res, 4000)).then(hit);
  try {
    return (await Promise.race([net, slow])) || await net;
  } catch (err) {
    const c = await hit();
    if (c) return c;
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const u = e.request.url;
  if (e.request.method !== 'GET') return;
  if (!u.startsWith(self.registration.scope) && !u.startsWith(CDN)) return;
  e.respondWith(handle(e.request));
});
