// Buscador rápido: Ctrl+K (o ⌘K) desde cualquier pantalla.
(function () {
  const root = document.getElementById('palette');
  if (!root) return;
  const input = root.querySelector('input');
  const list = root.querySelector('ul');
  let items = [], sel = 0, timer = null, ctrl = null;

  const open = () => { root.hidden = false; document.body.classList.add('pal-open'); input.value = ''; query(''); setTimeout(() => input.focus(), 0); };
  const close = () => { root.hidden = true; document.body.classList.remove('pal-open'); };

  function render() {
    list.innerHTML = '';
    if (!items.length) { list.innerHTML = '<li class="pal-empty">Sin resultados</li>'; return; }
    items.forEach((it, i) => {
      const li = document.createElement('li');
      li.className = i === sel ? 'on' : '';
      li.innerHTML = '<span class="pal-dot"></span><span class="pal-t"></span><span class="pal-s"></span><span class="pal-k"></span>';
      li.querySelector('.pal-t').textContent = it.label;
      li.querySelector('.pal-s').textContent = it.sub || '';
      li.querySelector('.pal-k').textContent = it.type;
      if (it.color) li.querySelector('.pal-dot').style.background = it.color;
      li.addEventListener('mousemove', () => { sel = i; mark(); });
      li.addEventListener('click', () => go(it));
      list.appendChild(li);
    });
  }
  const mark = () => Array.from(list.children).forEach((li, i) => li.classList.toggle('on', i === sel));
  const go = it => { if (it) location.href = it.href; };

  function query(q) {
    if (ctrl) ctrl.abort(); ctrl = new AbortController();
    fetch('/buscar?q=' + encodeURIComponent(q), { signal: ctrl.signal }).then(r => r.json()).then(r => { items = r; sel = 0; render(); }).catch(() => {});
  }

  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => query(input.value), 120); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); mark(); list.children[sel] && list.children[sel].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); mark(); list.children[sel] && list.children[sel].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); go(items[sel]); }
    else if (e.key === 'Escape') close();
  });
  root.addEventListener('click', e => { if (e.target === root) close(); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); root.hidden ? open() : close(); }
    else if (e.key === 'Escape' && !root.hidden) close();
  });
  document.querySelectorAll('[data-open-palette]').forEach(b => b.addEventListener('click', open));
})();
