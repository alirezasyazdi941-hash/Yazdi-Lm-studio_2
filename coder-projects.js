/* پروژه‌های چندفایلی و ماژولار: WebGL، Vite، Angular، پایتون، وانیلا، WebAssembly */
(function (root) {
  const P = [];
  const add = (id, group, name, keys, files, note) => P.push({ id, group, name, keys, note, files: Object.entries(files).map(([n, code]) => ({ name: n, lang: n.split('.').pop(), code: code.replace(/^\n/, '') })) });
  const html = (title, body, extra = '<script type="module" src="main.js"></script>') => `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
${body}
  ${extra}
</body>
</html>
`;
  const css = 'body {\n  margin: 0;\n  font: 16px/1.9 system-ui, Tahoma, sans-serif;\n  background: #0f172a;\n  color: #e2e8f0;\n  text-align: center;\n}\nbutton, input {\n  font: inherit;\n  min-height: 44px;\n  border-radius: 12px;\n  padding: 0 14px;\n}\n';

  /* ---------- WebGL ---------- */
  const glBase = `export function createProgram(gl, vertex, fragment) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  return program;
}

export function attribute(gl, program, name, data, size) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, name);
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
}
`;
  const canvasBody = '  <h1>WebGL</h1>\n  <canvas id="view" width="320" height="320"></canvas>';
  add('webgl-cube', 'WebGL', 'مکعب سه‌بعدی چرخان', /مکعب|cube|سه[\s‌]*بعدی|3d/i, {
    'index.html': html('مکعب WebGL', canvasBody), 'style.css': css, 'gl.js': glBase,
    'cube.js': `const faces = [
  [[-1,-1, 1], [ 1,-1, 1], [ 1, 1, 1], [-1, 1, 1], [1, 0.4, 0.4]],
  [[-1,-1,-1], [-1, 1,-1], [ 1, 1,-1], [ 1,-1,-1], [0.4, 1, 0.5]],
  [[-1, 1,-1], [-1, 1, 1], [ 1, 1, 1], [ 1, 1,-1], [0.4, 0.6, 1]],
  [[-1,-1,-1], [ 1,-1,-1], [ 1,-1, 1], [-1,-1, 1], [1, 0.8, 0.2]],
  [[ 1,-1,-1], [ 1, 1,-1], [ 1, 1, 1], [ 1,-1, 1], [0.8, 0.4, 1]],
  [[-1,-1,-1], [-1,-1, 1], [-1, 1, 1], [-1, 1,-1], [0.2, 0.9, 0.9]],
];

export const positions = [];
export const colors = [];
for (const [a, b, c, d, color] of faces) {
  for (const v of [a, b, c, a, c, d]) {
    positions.push(...v.map(x => x * 0.5));
    colors.push(...color);
  }
}
`,
    'main.js': `import { createProgram, attribute } from './gl.js';
import { positions, colors } from './cube.js';

const gl = document.querySelector('#view').getContext('webgl');

const vertex = \`
  attribute vec3 position;
  attribute vec3 color;
  uniform float angle;
  varying vec3 vColor;
  void main() {
    float c = cos(angle), s = sin(angle);
    mat3 ry = mat3(c, 0, -s,  0, 1, 0,  s, 0, c);
    mat3 rx = mat3(1, 0, 0,  0, c, s,  0, -s, c);
    vec3 p = rx * ry * position;
    gl_Position = vec4(p.xy, p.z * 0.5, 1.0);
    vColor = color;
  }\`;
const fragment = \`
  precision mediump float;
  varying vec3 vColor;
  void main() { gl_FragColor = vec4(vColor, 1.0); }\`;

const program = createProgram(gl, vertex, fragment);
attribute(gl, program, 'position', positions, 3);
attribute(gl, program, 'color', colors, 3);
const angle = gl.getUniformLocation(program, 'angle');
gl.enable(gl.DEPTH_TEST);

function frame(time) {
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(angle, time * 0.001);
  gl.drawArrays(gl.TRIANGLES, 0, positions.length / 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
` }, 'با یک سرور محلی اجرا کن: npx serve');
  add('webgl-triangle', 'WebGL', 'مثلث رنگی', /مثلث|triangle/i, { 'index.html': html('مثلث WebGL', canvasBody), 'style.css': css, 'gl.js': glBase,
    'main.js': `import { createProgram, attribute } from './gl.js';

const gl = document.querySelector('#view').getContext('webgl');
const program = createProgram(gl,
  \`attribute vec2 position; attribute vec3 color; varying vec3 v;
   void main() { v = color; gl_Position = vec4(position, 0.0, 1.0); }\`,
  \`precision mediump float; varying vec3 v;
   void main() { gl_FragColor = vec4(v, 1.0); }\`);

attribute(gl, program, 'position', [0, 0.8, -0.8, -0.6, 0.8, -0.6], 2);
attribute(gl, program, 'color', [1, 0, 0, 0, 1, 0, 0, 0, 1], 3);
gl.drawArrays(gl.TRIANGLES, 0, 3);
` });
  add('webgl-shader', 'WebGL', 'شیدر موج رنگی', /شیدر|shader|موج/i, { 'index.html': html('شیدر', canvasBody), 'style.css': css, 'gl.js': glBase,
    'main.js': `import { createProgram, attribute } from './gl.js';

const gl = document.querySelector('#view').getContext('webgl');
const program = createProgram(gl,
  'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }',
  \`precision mediump float;
   uniform float t;
   void main() {
     vec2 uv = gl_FragCoord.xy / 320.0;
     float w = sin(uv.x * 10.0 + t) + cos(uv.y * 10.0 - t);
     gl_FragColor = vec4(0.5 + 0.5 * sin(w + vec3(0.0, 2.0, 4.0)), 1.0);
   }\`);
attribute(gl, program, 'p', [-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1], 2);
const t = gl.getUniformLocation(program, 't');

(function frame(time = 0) {
  gl.uniform1f(t, time * 0.001);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  requestAnimationFrame(frame);
})();
` });

  /* ---------- Vite ---------- */
  const pkg = name => `{
  "name": "${name}",
  "private": true,
  "type": "module",
  "scripts": { "dev": "vite", "build": "vite build", "preview": "vite preview" },
  "devDependencies": { "vite": "^6.0.0" }
}
`;
  add('vite-todo', 'Vite', 'لیست کار ماژولار', /لیست کار|todo|تودو/i, { 'package.json': pkg('todo'), 'vite.config.js': "export default { base: './' };\n",
    'index.html': html('لیست کار', '  <h1>لیست کار</h1>\n  <form id="form"><input id="title" required placeholder="کار تازه"> <button>افزودن</button></form>\n  <ul id="list"></ul>'), 'style.css': css,
    'store.js': `const KEY = 'todos';

export function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
}

export function save(todos) {
  try { localStorage.setItem(KEY, JSON.stringify(todos)); } catch { /* حافظه در دسترس نیست */ }
}
`,
    'view.js': `export function render(list, todos, onToggle, onRemove) {
  list.replaceChildren(...todos.map((todo, index) => {
    const item = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = (todo.done ? '✅ ' : '⬜ ') + todo.title + ' ';
    text.onclick = () => onToggle(index);
    const remove = document.createElement('button');
    remove.textContent = 'حذف';
    remove.onclick = () => onRemove(index);
    item.append(text, remove);
    return item;
  }));
}
`,
    'main.js': `import { load, save } from './store.js';
import { render } from './view.js';

const form = document.querySelector('#form');
const input = document.querySelector('#title');
const list = document.querySelector('#list');
let todos = load();

function update(next) {
  todos = next;
  save(todos);
  render(list, todos,
    i => update(todos.map((t, n) => n === i ? { ...t, done: !t.done } : t)),
    i => update(todos.filter((_, n) => n !== i)));
}

form.onsubmit = event => {
  event.preventDefault();
  update([...todos, { title: input.value, done: false }]);
  input.value = '';
};
update(todos);
` }, 'اجرا: npm install سپس npm run dev');
  add('vite-counter', 'Vite', 'شروع پروژه (شمارنده)', /شمارنده|counter|vite|ویت/i, { 'package.json': pkg('counter'), 'index.html': html('شمارنده', '  <h1>Vite</h1>\n  <button id="count"></button>'), 'style.css': css,
    'counter.js': `export function counter(button) {
  let value = 0;
  const show = () => { button.textContent = 'شمارش: ' + value; };
  button.addEventListener('click', () => { value++; show(); });
  show();
}
`, 'main.js': `import { counter } from './counter.js';

counter(document.querySelector('#count'));
` }, 'اجرا: npm install سپس npm run dev');

  /* ---------- Angular (۱۷ به بعد، standalone) ---------- */
  const ng = 'پروژه بساز: npx @angular/cli new app --defaults ، سپس این فایل‌ها را در src جایگزین کن و ng serve بزن. پیش‌نمایش ندارد چون باید کامپایل شود.';
  const boot = `import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent).catch(console.error);
`;
  add('ng-todo', 'Angular', 'لیست کار با سرویس و signal', /لیست کار|todo|سرویس/i, { 'main.ts': boot,
    'app/todo.service.ts': `import { Injectable, computed, signal } from '@angular/core';

export interface Todo { title: string; done: boolean; }

@Injectable({ providedIn: 'root' })
export class TodoService {
  readonly todos = signal<Todo[]>([]);
  readonly left = computed(() => this.todos().filter(t => !t.done).length);

  add(title: string): void {
    if (title.trim()) this.todos.update(list => [...list, { title, done: false }]);
  }

  toggle(index: number): void {
    this.todos.update(list => list.map((t, i) => i === index ? { ...t, done: !t.done } : t));
  }
}
`,
    'app/app.component.ts': `import { Component, inject } from '@angular/core';
import { TodoService } from './todo.service';

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly service = inject(TodoService);
}
`,
    'app/app.component.html': `<h1>کارهای مانده: {{ service.left() }}</h1>
<input #box placeholder="کار تازه" (keyup.enter)="service.add(box.value); box.value = ''">
<ul>
  @for (todo of service.todos(); track $index) {
    <li (click)="service.toggle($index)">{{ todo.done ? '✅' : '⬜' }} {{ todo.title }}</li>
  } @empty {
    <li>کاری نیست</li>
  }
</ul>
` }, ng);
  add('ng-counter', 'Angular', 'کامپوننت ورودی و خروجی', /شمارنده|counter|کامپوننت|component|انگولار|angular|آنگولار/i, { 'main.ts': boot,
    'app/counter.component.ts': `import { Component, input, output, signal } from '@angular/core';

@Component({
  selector: 'app-counter',
  standalone: true,
  template: \`<button (click)="increase()">{{ label() }}: {{ value() }}</button>\`,
})
export class CounterComponent {
  readonly label = input('شمارش');
  readonly changed = output<number>();
  readonly value = signal(0);

  increase(): void {
    this.value.update(v => v + 1);
    this.changed.emit(this.value());
  }
}
`,
    'app/app.component.ts': `import { Component, signal } from '@angular/core';
import { CounterComponent } from './counter.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CounterComponent],
  template: \`
    <app-counter label="کلیک" (changed)="last.set($event)" />
    <p>آخرین مقدار: {{ last() }}</p>
  \`,
})
export class AppComponent {
  readonly last = signal(0);
}
` }, ng);

  /* ---------- پایتون ---------- */
  add('py-todo', 'پایتون', 'لیست کار خط فرمان', /لیست کار|todo/i, { 'storage.py': `import json
from pathlib import Path

FILE = Path("todos.json")


def load() -> list[dict]:
    return json.loads(FILE.read_text(encoding="utf-8")) if FILE.exists() else []


def save(todos: list[dict]) -> None:
    FILE.write_text(json.dumps(todos, ensure_ascii=False, indent=2), encoding="utf-8")
`, 'main.py': `import sys

from storage import load, save


def main(args: list[str]) -> None:
    todos = load()
    if args[:1] == ["add"]:
        todos.append({"title": " ".join(args[1:]), "done": False})
    elif args[:1] == ["done"]:
        todos[int(args[1]) - 1]["done"] = True
    for number, todo in enumerate(todos, 1):
        print(number, "x" if todo["done"] else " ", todo["title"])
    save(todos)


if __name__ == "__main__":
    main(sys.argv[1:])
` }, 'اجرا: python main.py add خرید نان');
  add('py-api', 'پایتون', 'سرور JSON بدون کتابخانه', /سرور|server|api|وب/i, { 'server.py': `import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ITEMS = [{"id": 1, "name": "فرش"}]


class Handler(BaseHTTPRequestHandler):
    def send_json(self, data, status=200):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/items":
            self.send_json(ITEMS)
        else:
            self.send_json({"error": "not found"}, 404)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
` }, 'اجرا: python server.py سپس http://127.0.0.1:8000/items');
  add('py-class', 'پایتون', 'کلاس و آزمون', /کلاس|class|شیء|oop|پایتون|python/i, { 'account.py': `class Account:
    def __init__(self, owner: str, balance: int = 0):
        self.owner = owner
        self.balance = balance

    def deposit(self, amount: int) -> None:
        if amount <= 0:
            raise ValueError("مبلغ باید مثبت باشد")
        self.balance += amount

    def withdraw(self, amount: int) -> None:
        if amount <= 0 or amount > self.balance:
            raise ValueError("برداشت نامعتبر")
        self.balance -= amount
`, 'test_account.py': `import unittest

from account import Account


class AccountTest(unittest.TestCase):
    def test_deposit_and_withdraw(self):
        account = Account("علی")
        account.deposit(100)
        account.withdraw(30)
        self.assertEqual(account.balance, 70)

    def test_overdraw(self):
        with self.assertRaises(ValueError):
            Account("علی").withdraw(1)


if __name__ == "__main__":
    unittest.main()
` }, 'آزمون: python test_account.py');

  /* ---------- وانیلا ---------- */
  add('css-grid', 'HTML و CSS', 'چیدمان واکنش‌گرا با Grid و Flex', /گرید|grid|فلکس|flex|چیدمان|ریسپانسیو|css/i, { 'index.html': html('چیدمان', '  <header><b>لوگو</b><nav><a>خانه</a><a>محصولات</a></nav></header>\n  <main>\n    <article>۱</article><article>۲</article><article>۳</article><article>۴</article>\n  </main>', ''),
    'style.css': css + 'header {\n  display: flex;\n  justify-content: space-between;\n  padding: 12px 20px;\n}\nnav { display: flex; gap: 16px; }\nmain {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));\n  gap: 12px;\n  padding: 16px;\n}\narticle { background: #1e293b; border-radius: 16px; padding: 32px; }\n' });
  add('css-anim', 'HTML و CSS', 'انیمیشن و کارت سه‌بعدی CSS', /انیمیشن|animation|متحرک/i, { 'index.html': html('انیمیشن', '  <div class="scene"><div class="card">سلام</div></div>', ''),
    'style.css': css + '.scene { perspective: 600px; padding: 60px; }\n.card {\n  width: 160px;\n  height: 200px;\n  margin: auto;\n  display: grid;\n  place-items: center;\n  border-radius: 20px;\n  background: linear-gradient(135deg, #7c3aed, #db2777);\n  animation: turn 4s linear infinite;\n}\n@keyframes turn { to { transform: rotateY(360deg); } }\n@media (prefers-reduced-motion: reduce) { .card { animation: none; } }\n' });
  add('js-fetch', 'جاوااسکریپت', 'دریافت داده با async/await', /fetch|دریافت داده|async|api/i, { 'index.html': html('دریافت داده', '  <button id="load">دریافت</button>\n  <pre id="out"></pre>'), 'style.css': css,
    'api.js': `export async function getJSON(url, timeout = 8000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error('خطای ' + response.status);
  return response.json();
}
`, 'main.js': `import { getJSON } from './api.js';

const out = document.querySelector('#out');
document.querySelector('#load').onclick = async () => {
  out.textContent = 'در حال دریافت…';
  try {
    const data = await getJSON('https://api.github.com/zen').catch(() => ({ note: 'دسترسی ممکن نشد' }));
    out.textContent = JSON.stringify(data, null, 2);
  } catch (error) {
    out.textContent = error.message;
  }
};
` });
  add('js-events', 'جاوااسکریپت', 'رویدادها: debounce و pub/sub', /debounce|throttle|رویداد|event|جاوا[\s‌]*اسکریپت|javascript/i, { 'index.html': html('رویدادها', '  <input id="q" placeholder="تایپ کن">\n  <p id="out"></p>'), 'style.css': css,
    'utils.js': `export function debounce(fn, wait = 300) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function createBus() {
  const handlers = new Map();
  return {
    on(name, fn) { handlers.set(name, [...(handlers.get(name) ?? []), fn]); },
    emit(name, data) { (handlers.get(name) ?? []).forEach(fn => fn(data)); },
  };
}
`, 'main.js': `import { debounce, createBus } from './utils.js';

const bus = createBus();
bus.on('search', text => { document.querySelector('#out').textContent = 'جستجو: ' + text; });
document.querySelector('#q').oninput = debounce(e => bus.emit('search', e.target.value));
` });

  /* ---------- WebAssembly ---------- */
  add('wasm', 'WebAssembly', 'جمع، فاکتوریل و فیبوناچی', /wasm|وب[\s‌]*اسمبلی|assembly|اسمبلی|wat/i, { 'math.wat': `(module
  (func (export "add") (param i32 i32) (result i32)
    local.get 0 local.get 1 i32.add)
  (func (export "fact") (param $n i32) (result i32) (local $r i32)
    i32.const 1 local.set $r
    block loop
      local.get $n i32.const 2 i32.lt_s br_if 1
      local.get $r local.get $n i32.mul local.set $r
      local.get $n i32.const 1 i32.sub local.set $n
      br 0
    end end
    local.get $r)
  (func (export "fib") (param $n i32) (result i32) (local $a i32) (local $b i32) (local $t i32)
    i32.const 1 local.set $b
    block loop
      local.get $n i32.eqz br_if 1
      local.get $a local.get $b i32.add local.set $t
      local.get $b local.set $a
      local.get $t local.set $b
      local.get $n i32.const 1 i32.sub local.set $n
      br 0
    end end
    local.get $a))
`, 'index.html': html('WebAssembly', '  <h1>WebAssembly</h1>\n  <pre id="out"></pre>'), 'style.css': css,
    'wasm.js': `// بایت‌های کامپایل‌شدهٔ math.wat (برای ساخت دوباره: wat2wasm math.wat)
export const bytes = new Uint8Array([0,97,115,109,1,0,0,0,1,12,2,96,2,127,127,1,127,96,1,127,1,127,3,4,3,0,1,1,7,20,3,3,97,100,100,0,0,4,102,97,99,116,0,1,3,102,105,98,0,2,10,95,3,7,0,32,0,32,1,106,11,39,1,1,127,65,1,33,1,2,64,3,64,32,0,65,2,72,13,1,32,1,32,0,108,33,1,32,0,65,1,107,33,0,12,0,11,11,32,1,11,45,1,3,127,65,1,33,2,2,64,3,64,32,0,69,13,1,32,1,32,2,106,33,3,32,2,33,1,32,3,33,2,32,0,65,1,107,33,0,12,0,11,11,32,1,11]);
`, 'main.js': `import { bytes } from './wasm.js';

WebAssembly.instantiate(bytes).then(({ instance }) => {
  const { add, fact, fib } = instance.exports;
  document.querySelector('#out').textContent =
    \`add(2,3) = \${add(2, 3)}\\nfact(5) = \${fact(5)}\\nfib(10) = \${fib(10)}\`;
});
` }, 'در پیش‌نمایش اجرا می‌شود.');

  const GROUPS = [['WebGL', /webgl|وب[\s‌]*جی[\s‌]*(ال|پی[\s‌]*ال)|webgpl|شیدر|shader/i], ['Vite', /vite|ویت[هۀ]?(?![\u0621-\u06CC])/i], ['Angular', /angular|[اآ]نگولار/i], ['WebAssembly', /wasm|وب[\s‌]*اسمبلی|web\s*assembly|(?<![\u0621-\u06CC])اسمبلی/i], ['پایتون', /پایتون|python/i], ['HTML و CSS', /css|سی[\s‌]*اس[\s‌]*اس|html|اچ[\s‌]*تی[\s‌]*ام[\s‌]*ال/i], ['جاوااسکریپت', /جاوا[\s‌]*اسکریپت|javascript|(?<![a-z])js(?![a-z])|وانیلا|vanilla/i]];
  function find(q) {
    const group = GROUPS.find(g => g[1].test(q))?.[0]; if (!group) return null;
    const own = P.filter(p => p.group === group);
    return own.find(p => p.keys.test(q)) || own[0];
  }
  const list = () => [...new Set(P.map(p => p.group))].map(g => `**${g}:** ${P.filter(p => p.group === g).map(p => p.name).join('، ')}`).join('\n');
  const api = { find, list, all: P };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoderProjects = api;
})(typeof window !== 'undefined' ? window : globalThis);
