(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // Confirmaciones en acciones destructivas
  document.addEventListener('submit', e => {
    const msg = e.target.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) e.preventDefault();
  });


  // Tamaño de la letra (se recuerda en este navegador)
  const sizeBtns = $$('.size-ctl [data-size]');
  const cur = document.documentElement.getAttribute('data-size') || 'm';
  sizeBtns.forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.size === cur));
    b.addEventListener('click', () => {
      document.documentElement.setAttribute('data-size', b.dataset.size);
      try { localStorage.setItem('size', b.dataset.size); } catch (e) { /* sin almacenamiento */ }
      sizeBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    });
  });

  // Imágenes (escudo, foto): se reducen en el navegador y viajan como dataURL.
  $$('input[type=file][data-image-to]').forEach(inp => {
    inp.addEventListener('change', () => {
      const file = inp.files[0];
      const target = document.getElementById(inp.dataset.imageTo);
      const preview = inp.dataset.preview ? document.getElementById(inp.dataset.preview) : null;
      if (!file || !target) return;
      const max = Number(inp.dataset.max || 160);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const url = c.toDataURL('image/png');
        target.value = url;
        if (preview) { preview.src = url; preview.hidden = false; }
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(file);
    });
  });
  $$('[data-clear-image]').forEach(b => b.addEventListener('click', () => {
    const t = document.getElementById(b.dataset.clearImage);
    if (t) t.value = 'CLEAR';
    const p = b.dataset.preview && document.getElementById(b.dataset.preview);
    if (p) p.hidden = true;
  }));

  // Nómina de vocalía: botones − / + grandes para goles y tarjetas (el campo sigue siendo un input normal)
  $$('.roster input[type=number]').forEach(inp => {
    const td = inp.closest('td');
    const wrap = document.createElement('div');
    wrap.className = 'stepper' + (td.classList.contains('yc') ? ' yc' : '') + (td.classList.contains('rc') ? ' rc' : '');
    const mk = (txt, label) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.setAttribute('aria-label', label); return b; };
    const minus = mk('−', 'Quitar uno'), plus = mk('+', 'Sumar uno');
    inp.parentNode.insertBefore(wrap, inp); wrap.append(minus, inp, plus);
    const set = v => {
      const lo = Number(inp.min || 0), hi = Number(inp.max || 99);
      v = Math.max(lo, Math.min(hi, v)); inp.value = v || '';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    };
    minus.addEventListener('click', () => set((parseInt(inp.value, 10) || 0) - 1));
    plus.addEventListener('click', () => set((parseInt(inp.value, 10) || 0) + 1));
  });

  // Hoja de vocalía: el marcador se sugiere con los goles por jugador.
  const form = $('#vocalia-form');
  if (form) {
    const sum = side => $$(`input[data-goals="${side}"]`, form).reduce((a, i) => a + (parseInt(i.value, 10) || 0), 0);
    const home = $('#homeScore'), away = $('#awayScore'), note = $('#auto-note');
    let touched = home.value !== '' || away.value !== '';
    const bump = el => { el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick'); };
    const refresh = () => {
      if (touched) return;
      const h = String(sum('home')), a = String(sum('away'));
      if (home.value !== h) { home.value = h; bump(home); }
      if (away.value !== a) { away.value = a; bump(away); }
    };
    [home, away].forEach(i => i.addEventListener('input', () => { touched = true; if (note) note.textContent = 'Marcador editado a mano.'; }));
    form.addEventListener('input', e => { if (e.target.matches('input[data-goals]')) refresh(); });
    const reset = $('#score-from-goals');
    if (reset) reset.addEventListener('click', () => { touched = false; refresh(); if (note) note.textContent = 'El marcador se calcula con los goles anotados.'; });
  }


  // Hoja de vocalía: lista de lo que falta antes de guardar
  const vf = $('#vocalia-form');
  if (vf) {
    const todo = $('#todo'), note = $('#save-note');
    const check = () => {
      const status = (vf.querySelector('input[name=status]:checked') || {}).value;
      const played = status === 'Jugado' || status === 'Walkover';
      const missing = [];
      if (played) {
        if ($('#homeScore').value === '' || $('#awayScore').value === '') missing.push('poner el marcador');
        const signed = $$('.sig.signed', vf).length;
        if (signed < 4) missing.push(signed === 3 ? 'falta 1 firma' : `faltan ${4 - signed} firmas`);
      }
      const ok = missing.length === 0;
      todo.className = 'todo no-print ' + (ok ? 'ok' : 'warn');
      todo.textContent = !status ? 'Elige primero si el partido ya se jugó.' : (played ? (ok ? 'Todo listo. Ya puedes guardar la hoja.' : 'Antes de guardar: ' + missing.join(' y ') + '.') : 'Puedes guardar. Todavía no se piden goles ni firmas.');
      if (note) note.textContent = ok || !played ? 'Al guardar se actualizan la tabla, los goleadores y las multas por tarjeta.' : 'Puedes guardar ahora y completar las firmas después.';
    };
    vf.addEventListener('input', check); vf.addEventListener('change', check);
    vf.addEventListener('pointerup', () => setTimeout(check, 50));
    $$('[data-sig-clear]', vf).forEach(b => b.addEventListener('click', () => setTimeout(check, 50)));
    check();
  }

  // Tesorería: conceptos frecuentes del Art. 19 / 27 / 55
  $$('[data-preset]').forEach(b => b.addEventListener('click', () => {
    $('#tx-concept').value = b.dataset.concept;
    $('#tx-amount').value = b.dataset.amount;
    $('#tx-type').value = 'ingreso';
  }));

  // Documentos: plantillas
  const tpl = $('#doc-type');
  if (tpl && window.DOC_TEMPLATES) {
    const apply = () => {
      const t = window.DOC_TEMPLATES[tpl.value];
      if (!t) return;
      $('#doc-code').value = t.code; $('#doc-title').value = t.title; $('#doc-body').value = t.body;
    };
    tpl.addEventListener('change', apply);
    apply();
  }

  // Reglamento: búsqueda y filtro por capítulo
  const q = $('#rules-q');
  if (q) {
    const items = $$('[data-rule]');
    const blocks = $$('[data-block]');
    const orig = new Map(items.map(el => [el, el.innerHTML]));
    const run = () => {
      const term = q.value.trim().toLowerCase();
      let n = 0;
      items.forEach(el => {
        const hit = !term || el.textContent.toLowerCase().includes(term);
        el.hidden = !hit;
        el.innerHTML = orig.get(el);
        if (hit && term) {
          n++;
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
          nodes.forEach(node => {
            const i = node.nodeValue.toLowerCase().indexOf(term);
            if (i < 0) return;
            const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + term.length);
            const m = document.createElement('mark'); r.surroundContents(m);
          });
        } else if (hit) n++;
      });
      blocks.forEach(b => { b.hidden = !$$('[data-rule]:not([hidden])', b).length; });
      const c = $('#rules-count'); if (c) c.textContent = term ? `${n} resultado${n === 1 ? '' : 's'}` : '';
    };
    q.addEventListener('input', run);
  }

  // Respaldo: leer el archivo JSON en el navegador y enviarlo como texto
  const restore = $('#restore-file');
  if (restore) restore.addEventListener('change', () => {
    const f = restore.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { $('#restore-data').value = String(r.result); $('#restore-btn').disabled = false; $('#restore-name').textContent = f.name; };
    r.readAsText(f);
  });
})();
