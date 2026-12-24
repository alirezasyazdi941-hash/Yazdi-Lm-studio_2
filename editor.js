/* پنجره‌ی ویرایش آموخته‌ها */
window.FaEditor = (L, onChange) => {
  const $ = id => document.getElementById(id);
  let editing = null;
  const reset = () => { editing = null; $('ltext').value = ''; $('ladd').textContent = 'افزودن'; $('lcancel').hidden = true; };
  function draw() {
    const f = $('lfind').value.trim(), box = $('llist'); box.textContent = '';
    const items = L.list().filter(x => x.line.includes(f));
    if (!items.length) box.textContent = 'چیزی پیدا نشد.';
    for (const it of items) {
      const row = document.createElement('div'), t = document.createElement('span'); row.className = 'litem'; t.textContent = it.line; row.appendChild(t);
      for (const [label, fn] of [['ویرایش', () => { editing = it; $('ltext').value = it.line; $('ladd').textContent = 'ذخیره تغییر'; $('lcancel').hidden = false; $('ltext').focus(); }],
        ['حذف', () => { if (confirm('حذف شود؟\n' + it.line)) { L.remove(it); reset(); draw(); onChange(); } }]]) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; row.appendChild(b);
      }
      box.appendChild(row);
    }
  }
  $('ladd').onclick = () => {
    const v = $('ltext').value.trim(); if (!v) return;
    const r = editing ? L.edit(editing, v) : L.text(v);
    if (r.ok) reset();
    $('lmsg').textContent = r.text; draw(); onChange();
  };
  $('lcancel').onclick = reset;
  $('lfind').oninput = draw;
  return { open() { reset(); $('lmsg').textContent = ''; $('lfind').value = ''; draw(); } };
};
