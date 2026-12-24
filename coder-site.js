/* سازندهٔ سایت: از درخواست فارسی، یک فایل HTML کامل و مستقل */
(function (root) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NUM = { دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6, هفت: 7, هشت: 8 };
  const digits = s => s.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));

  function spec(q) {
    let s = digits(q.replace(/\u200c/g, ' '));
    const noCart = /(بدون|بی) ?سبد( خرید)?|سبد( خرید)? (نداشته|نمی ?خوا|لازم نیست)/.test(s);
    s = s.replace(/ ?(و )?(بدون|بی) ?سبد( خرید)?/g, '');
    const noShop = /(بدون|بی) ?(فروش(گاه)?( آنلاین| اینترنتی)?|خرید آنلاین)/.test(s);
    s = s.replace(/ ?(و )?(بدون|بی) ?(فروش(گاه)?( آنلاین| اینترنتی)?|خرید آنلاین)/g, '');
    const n = /(دو|سه|چهار|پنج|شش|هفت|هشت|\d)\s*(قسمت|بخش)/.exec(s);
    const toys = /(اسباب|اثباب)\s*بازی/.test(s), shop = toys || /فروش|فروشگاه/.test(s);
    const about = /برای\s+(.+?)(?=\s+(?:با|که|و سه|در \S+ (?:قسمت|بخش)|دارای|بساز|طراحی)(?=\s|$)|[.،]|$)/.exec(s);
    const carpet = /(?<![\u0621-\u06CC])(فرش|قالی|گلیم)/.test(s);
    const named = /(?:وب ?سایت|سایت|فروشگاه)\s+(?!تعاملی|شخصی|ساده|سه بعدی)(.+?)(?=\s+(?:با|که|در|لنیز|سه بعدی|بساز|طراحی|درست|بنویس|می ?خوام)(?=\s|$)|[.،]|$)/.exec(s);
    const topic = about ? about[1] : named && !/^(لنیز|بساز)/.test(named[1]) ? named[1] : toys ? 'فروش اسباب‌بازی' : /ماشین حساب/.test(s) ? 'ماشین حساب' : /لیست کار/.test(s) ? 'لیست کارها' : shop ? 'فروشگاه' : 'سایت من';
    const count = Math.max(2, Math.min(8, n ? NUM[n[1]] || +n[1] : 4));
    return { topic, count, toys, shop: shop || carpet, cart: (shop || carpet) && !noCart && !noShop, carpet, app: /ماشین حساب/.test(s) ? 'calc' : /لیست کار/.test(s) ? 'todo' : null,
      three: /سه بعدی|3d|webgl|وب (جی ال|لنیز)/i.test(s), lenis: /لنیز|lenis/i.test(s), db: /دی بی|indexed|پایگاه داده|دیتابیس/i.test(s) };
  }
  function sections(p) {
    const pool = p.carpet ? [['خانه', 'تازه‌ها', 'پرفروش‌ها'], ['فرش دستباف', 'طرح تبریز', 'طرح کاشان'], ['فرش ماشینی', 'طرح سنتی', 'طرح مدرن'], ['گلیم و گبه', 'گلیم', 'گبه'], ['راهنمای خرید', 'اندازه', 'نگهداری'], ['خدمات', 'ارسال', 'شست‌وشو'], ['درباره ما', 'داستان ما', 'تماس'], ['گالری', 'کلاسیک', 'امروزی']]
      : p.toys ? [['خانه', 'تازه‌ها', 'پرفروش‌ها'], ['عروسک‌ها', 'خرس پشمالو', 'عروسک پارچه‌ای'], ['ساختنی‌ها', 'مکعب رنگی', 'قطار چوبی'], ['فکری و آموزشی', 'پازل حیوانات', 'شطرنج کودک'], ['ماشین‌ها', 'ماشین مسابقه', 'کامیون'], ['ورزشی', 'توپ نرم', 'سه‌چرخه'], ['هنری', 'مدادرنگی', 'خمیر بازی'], ['موسیقی', 'بلز', 'طبل']]
      : p.shop ? [['خانه', 'تازه‌ها', 'پرفروش‌ها'], ['محصولات', 'محصول الف', 'محصول ب'], ['پیشنهادها', 'بسته ویژه', 'تخفیف هفته'], ['خدمات', 'ارسال', 'ضمانت'], ['درباره ما', 'داستان ما', 'تماس'], ['راهنما', 'خرید', 'پرسش‌ها'], ['مقاله‌ها', 'نکته اول', 'نکته دوم'], ['همکاری', 'شرایط', 'فرم']]
        : [['خانه', 'معرفی', 'تازه‌ها'], ['خدمات', 'خدمت اول', 'خدمت دوم'], ['نمونه کارها', 'نمونه اول', 'نمونه دوم'], ['درباره', 'داستان', 'تیم'], ['تماس', 'نشانی', 'پیام'], ['مقاله‌ها', 'یک', 'دو'], ['پرسش‌ها', 'عمومی', 'فنی'], ['گالری', 'عکس‌ها', 'ویدیوها']];
    return pool.slice(0, p.count);
  }
  const BASE = 'body{margin:0;font:16px/1.9 system-ui,Tahoma,sans-serif;background:#fff7ed;color:#1f2937}*{box-sizing:border-box}button,input{font:inherit;min-height:44px;border-radius:12px;border:1px solid #0002;padding:0 14px}button{background:#7c3aed;color:#fff;cursor:pointer}';
  const page = (title, css, body, js) => `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>${BASE}${css}</style>
</head>
<body>
${body}
<script>
${js}
</script>
</body>
</html>
`;
  const calc = () => page('ماشین حساب', 'main{max-width:340px;margin:24px auto;padding:12px}#d{width:100%;direction:ltr;font-size:28px;margin-bottom:8px}.g{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;direction:ltr}',
    '<main><input id="d" readonly aria-label="نمایش"><div class="g" id="g"></div></main>',
    `const d=document.getElementById('d');
function calc(s){const t=s.match(/\\d+\\.?\\d*|[-+*/]/g)||[];let i=0;
const num=()=>t[i]==='-'?(i++,-num()):Number(t[i++]);
const mul=()=>{let v=num();while(t[i]==='*'||t[i]==='/'){const o=t[i++],n=num();v=o==='*'?v*n:v/n}return v};
let v=mul();while(t[i]==='+'||t[i]==='-'){const o=t[i++],n=mul();v=o==='+'?v+n:v-n}return v}
'7 8 9 / 4 5 6 * 1 2 3 - 0 . = + C'.split(' ').forEach(k=>{const b=document.createElement('button');b.textContent=k;b.onclick=()=>{if(k==='C')d.value='';else if(k==='='){const r=calc(d.value);d.value=Number.isFinite(r)?+r.toFixed(10):'خطا'}else d.value+=k};g.appendChild(b)});`);
  const todo = () => page('لیست کارها', 'main{max-width:480px;margin:24px auto;padding:12px}form{display:flex;gap:8px}input{flex:1;min-width:0}li{display:flex;gap:8px;align-items:center;margin:8px 0}li span{flex:1}.done{text-decoration:line-through;opacity:.5}',
    '<main><h1>لیست کارها</h1><form id="f"><input id="t" placeholder="کار تازه" required><button>افزودن</button></form><ul id="l"></ul></main>',
    `let a=[];try{a=JSON.parse(localStorage.todo||'[]')}catch(e){}
function draw(){try{localStorage.todo=JSON.stringify(a)}catch(e){}l.textContent='';a.forEach((x,i)=>{const li=document.createElement('li'),s=document.createElement('span'),b=document.createElement('button');s.textContent=x.t;s.className=x.d?'done':'';s.onclick=()=>{x.d=!x.d;draw()};b.textContent='حذف';b.onclick=()=>{a.splice(i,1);draw()};li.append(s,b);l.appendChild(li)})}
f.onsubmit=e=>{e.preventDefault();a.push({t:t.value,d:false});t.value='';draw()};draw();`);

  /* سایت چندماژولی: data ← db ← ui ← main (به‌علاوهٔ cube و scroll در صورت نیاز) */
  function website(p) {
    const S = sections(p).map(([name, ...pages]) => ({ name, pages }));
    const EMOJI = p.carpet ? ['🧶', '🏵️', '🌺', '🪡', '🏺'] : p.toys ? ['🧸', '🧩', '🚂', '🎨', '⚽', '🎲', '🪁', '🥁'] : ['✨', '📦', '⭐', '🛍️', '💡', '🎯'];
    const rules = [
      ['body', 'margin: 0; font: 16px/1.9 system-ui, Tahoma, sans-serif; background: #fff7ed; color: #1f2937'],
      ['*', 'box-sizing: border-box'],
      ['button', 'font: inherit; min-height: 44px; border: 0; border-radius: 12px; padding: 0 14px; background: #7c3aed; color: #fff; cursor: pointer'],
      ['html', 'scroll-behavior: smooth'],
      ['header', 'position: sticky; top: 0; z-index: 2; padding: 8px 12px; background: #fff; box-shadow: 0 2px 12px #0001'],
      ['nav', 'display: flex; gap: 8px; overflow-x: auto; touch-action: pan-x'],
      ['nav a, .card a', 'text-decoration: none; color: inherit; padding: 8px 14px; border-radius: 99px; background: #f3f4f6; white-space: nowrap'],
      ['nav a.on', 'background: #7c3aed; color: #fff'],
      ['main', 'max-width: 900px; margin: auto; padding: 16px'],
      ['.grid', 'display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px'],
      ['.card', 'background: #fff; border-radius: 20px; padding: 18px; text-align: center; box-shadow: 0 8px 24px #0001; transition: transform .15s'],
      ['.card .emoji', 'font-size: 64px'],
      ...(p.three ? [['#cube', 'display: block; width: 100%; height: 240px; touch-action: pan-y; cursor: grab']] : []),
    ];
    const css = rules.map(([sel, body]) => `${sel} {\n  ${body.split('; ').join(';\n  ')};\n}\n`).join('\n');
    const indexHTML = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(p.topic)}</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <strong>${esc(p.topic)}</strong>
    <nav id="menu"></nav>
  </header>
  <main>
${p.three ? '    <canvas id="cube" aria-label="مکعب سه‌بعدی؛ با کشیدن بچرخان"></canvas>\n' : ''}    <div id="view"></div>
  </main>
  <script type="module" src="main.js"></script>
</body>
</html>
`;
    const files = {
      'index.html': indexHTML,
      'style.css': css,
      'data.js': `export const SHOP = ${p.cart};
export const EMOJI = ${JSON.stringify(EMOJI)};
export const SITE = ${JSON.stringify(S, null, 2).replace(/</g, '\\u003c')};
`,
      'db.js': `/* سبد خرید در IndexedDB؛ اگر در دسترس نباشد (مثلاً در پیش‌نمایش)، در حافظه می‌ماند */
const memory = [];
let database = null;

export function openDB() {
  return new Promise(resolve => {
    try {
      const request = indexedDB.open('site-db', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('cart', { autoIncrement: true });
      request.onsuccess = () => resolve(database = request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const store = mode => database.transaction('cart', mode).objectStore('cart');
const done = request => new Promise(resolve => { request.onsuccess = () => resolve(request.result); request.onerror = () => resolve([]); });

export async function loadCart() {
  return database ? done(store('readonly').getAll()) : [...memory];
}

export async function addToCart(item) {
  return database ? done(store('readwrite').add(item)) : memory.push(item);
}

export async function clearCart() {
  return database ? done(store('readwrite').clear()) : memory.splice(0);
}
`,
      'ui.js': `import { EMOJI } from './data.js';

export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function link(text, path, go, className) {
  const a = element('a', text, className);
  a.href = '#' + path;
  a.onclick = event => { event.preventDefault(); go(path); };
  return a;
}

/* کارت با کج‌شدن سه‌بعدی زیر انگشت */
export function card(title, index) {
  const node = element('article', '', 'card');
  node.append(element('div', EMOJI[index % EMOJI.length], 'emoji'), element('h3', title));
  node.onpointermove = e => {
    const box = node.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    node.style.transform = \`perspective(600px) rotateY(\${x * 14}deg) rotateX(\${-y * 14}deg)\`;
  };
  node.onpointerleave = node.onpointercancel = () => { node.style.transform = ''; };
  return node;
}
`,
      'main.js': `import { SITE, SHOP } from './data.js';
import { openDB, loadCart, addToCart, clearCart } from './db.js';
import { element, link, card } from './ui.js';
${p.three ? "import { startCube } from './cube.js';\n" : ''}${p.lenis ? "import { smoothScroll } from './scroll.js';\n" : ''}
const menu = document.querySelector('#menu');
const view = document.querySelector('#view');
let path = '0';
let turn = 0;

function go(next) {
  path = next;
  draw();
  scrollTo(0, 0);
}

function drawMenu(active, count) {
  menu.replaceChildren(...SITE.map((section, i) => link(section.name, String(i), go, i === active ? 'on' : '')));
  if (SHOP) menu.append(link('🛒 ' + count, 'cart', go, path === 'cart' ? 'on' : ''));
}

function cartPage(items) {
  view.append(element('h1', 'سبد خرید'), ...items.map(item => element('p', item)));
  if (!items.length) return view.append(element('p', 'سبد خالی است.'));
  const button = element('button', 'خالی کردن');
  button.onclick = async () => { await clearCart(); draw(); };
  view.append(button);
}

function sectionPage(section, s) {
  const grid = element('div', '', 'grid');
  section.pages.forEach((name, i) => {
    const node = card(name, s * 2 + i);
    node.append(link('دیدن صفحه', s + '/' + i, go));
    grid.append(node);
  });
  view.append(element('h1', section.name), grid);
}

function itemPage(section, s, q) {
  const name = section.pages[q];
  view.append(link('← ' + section.name, String(s), go), element('h1', name), card(name, s * 2 + q), element('p', 'متن معرفی «' + name + '» را اینجا بنویس.'));
  if (!SHOP) return;
  const button = element('button', 'افزودن به سبد');
  button.onclick = async () => { await addToCart(name); draw(); };
  view.append(button);
}

async function draw() {
  const mine = ++turn;
  const items = await loadCart();
  if (mine !== turn) return;
  const [s, q] = path.split('/').map(Number);
  drawMenu(s, items.length);
  view.replaceChildren();
  if (path === 'cart') cartPage(items);
  else if (Number.isInteger(q)) itemPage(SITE[s], s, q);
  else sectionPage(SITE[s], s);
}

openDB().then(draw);
${p.three ? "startCube(document.querySelector('#cube'));\n" : ''}${p.lenis ? 'smoothScroll();\n' : ''}`,
    };
    if (p.three) files['cube.js'] = `/* مکعب سه‌بعدی بدون کتابخانه؛ با انگشت می‌چرخد */
const POINTS = [];
for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) POINTS.push([x, y, z]);
const FACES = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
const COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#a78bfa', '#f472b6'];

export function startCube(canvas) {
  const context = canvas.getContext('2d');
  let ax = 0.5, ay = 0.6, drag = null;

  const project = ([x, y, z]) => {
    const X = x * Math.cos(ay) + z * Math.sin(ay);
    const Z1 = z * Math.cos(ay) - x * Math.sin(ay);
    const Y = y * Math.cos(ax) - Z1 * Math.sin(ax);
    const Z = y * Math.sin(ax) + Z1 * Math.cos(ax);
    const k = 260 / (Z + 4.5);
    return [canvas.width / 2 + X * k, canvas.height / 2 + Y * k, Z];
  };

  canvas.onpointerdown = e => { drag = [e.clientX, e.clientY]; };
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('pointercancel', () => { drag = null; });
  window.addEventListener('pointermove', e => {
    if (!drag) return;
    ay += (e.clientX - drag[0]) * 0.01;
    ax += (e.clientY - drag[1]) * 0.01;
    drag = [e.clientX, e.clientY];
  });

  (function frame() {
    if (canvas.width !== canvas.clientWidth) { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; }
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!drag) ay += 0.01;
    const points = POINTS.map(project);
    const depth = face => face.reduce((sum, v) => sum + points[v][2], 0);
    FACES.map((face, i) => ({ face, i })).sort((a, b) => depth(b.face) - depth(a.face)).forEach(({ face, i }) => {
      context.beginPath();
      face.forEach((v, n) => context[n ? 'lineTo' : 'moveTo'](points[v][0], points[v][1]));
      context.closePath();
      context.fillStyle = COLORS[i];
      context.fill();
      context.stroke();
    });
    requestAnimationFrame(frame);
  })();
}
`;
    if (p.lenis) files['scroll.js'] = `/* اسکرول نرم Lenis؛ اگر بارگذاری نشود، اسکرول عادی کار می‌کند */
export function smoothScroll() {
  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/lenis@1/dist/lenis.min.js';
  script.onload = () => {
    const lenis = new window.Lenis();
    const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  };
  document.head.appendChild(script);
}
`;
    const list = Object.entries(files).map(([name, code]) => ({ name, lang: name.split('.').pop(), code }));
    return { files: list, S };
  }

  function build(q) {
    const p = spec(q);
    if (p.app) return { text: `**${p.topic}** ساخته شد.`, steps: ['تشخیص نوع برنامه', 'ساخت از قالب'], art: { title: p.topic, lang: 'html', code: p.app === 'calc' ? calc() : todo() } };
    const { files, S } = website(p);
    const has = [`${S.length} بخش: ${S.map(x => x.name).join('، ')}`, 'هر بخش صفحه‌های داخلی دارد', p.cart && 'سبد خرید', (p.db || p.cart) && 'ذخیرهٔ سبد در IndexedDB', p.three && 'مکعب و کارت‌های سه‌بعدی (بدون WebGL)', p.lenis && 'اسکرول نرم Lenis', 'لمسی و مناسب موبایل'].filter(Boolean);
    return { text: `**سایت «${p.topic}»** آماده است؛ ${files.length} فایل ماژولار.\n${has.map(x => '• ' + x).join('\n')}\n\nمتن‌ها و محصولات نمونه‌اند؛ در کنواس عوضشان کن. پرداخت واقعی ندارد.`, steps: ['خواندن خواسته‌ها از جمله', 'ساخت از قالب (مدل زبانی نیست)'], art: { title: p.topic, lang: 'html', files } };
  }
  const api = { build, spec };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoderSite = api;
})(typeof window !== 'undefined' ? window : globalThis);
