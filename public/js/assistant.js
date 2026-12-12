// Burbuja del asistente: pregunta a /asistente y pinta la respuesta (solo texto, nunca HTML del servidor).
(function () {
  const box = document.getElementById('bot');
  if (!box) return;
  const log = document.getElementById('bot-log');
  const chipsEl = document.getElementById('bot-chips');
  const form = document.getElementById('bot-form');
  const input = document.getElementById('bot-input');
  const fab = document.querySelector('[data-bot-open]');
  const KEY = 'botLog';
  let history = [];
  try { history = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) { history = []; }
  let busy = false;
  let lastCtx = null;

  // **negrita** sin innerHTML
  function rich(el, text) {
    text.split(/(\*\*[^*]+\*\*)/).forEach(part => {
      if (/^\*\*[^*]+\*\*$/.test(part)) { const b = document.createElement('strong'); b.textContent = part.slice(2, -2); el.appendChild(b); }
      else el.appendChild(document.createTextNode(part));
    });
  }

  function bubble(role, text, links) {
    const row = document.createElement('div');
    row.className = 'bot-msg ' + (role === 'bot' ? 'ai' : 'me');
    const b = document.createElement('div');
    b.className = 'bot-bubble';
    String(text).split('\n').forEach(line => {
      const p = document.createElement('p');
      if (line.startsWith('• ')) { p.className = 'li'; line = line.slice(2); }
      if (!line) p.className += ' gap';
      rich(p, line); b.appendChild(p);
    });
    if (links && links.length) {
      const wrap = document.createElement('div'); wrap.className = 'bot-links';
      links.forEach(l => { const a = document.createElement('a'); a.href = l.href; a.className = 'btn btn-sm'; a.textContent = l.label; wrap.appendChild(a); });
      b.appendChild(wrap);
    }
    row.appendChild(b); log.appendChild(row);
    log.scrollTop = log.scrollHeight;
    return row;
  }

  function chips(list) {
    chipsEl.innerHTML = '';
    (list || []).slice(0, 6).forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = c;
      b.addEventListener('click', () => ask(c)); chipsEl.appendChild(b);
    });
  }

  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(history.slice(-30))); } catch (e) { /* sin almacenamiento */ } }

  async function ask(q) {
    q = q.trim(); if (!q || busy) return;
    busy = true; input.value = '';
    bubble('me', q); history.push({ r: 'me', t: q });
    chips([]);
    const typing = bubble('bot', '…'); typing.classList.add('typing');
    try {
      const r = await fetch('/asistente?q=' + encodeURIComponent(q) + '&cat=' + encodeURIComponent(document.body.dataset.cat || '') + (lastCtx ? '&last=' + encodeURIComponent(JSON.stringify(lastCtx)) : ''), { headers: { Accept: 'application/json' } });
      const d = await r.json();
      typing.remove();
      if (d.ctx) lastCtx = d.ctx;
      bubble('bot', d.text, d.links); history.push({ r: 'bot', t: d.text, l: d.links });
      chips(d.chips);
    } catch (e) {
      typing.remove();
      bubble('bot', 'No pude responder ahora. Revisa tu conexión e inténtalo de nuevo.');
    }
    busy = false; save(); input.focus();
  }

  function open() {
    box.hidden = false; fab.hidden = true;
    if (!log.children.length) {
      if (history.length) history.forEach(m => bubble(m.r, m.t, m.l));
      else {
        bubble('bot', 'Hola. Soy el asistente de la Liga El Mirador. Pregúntame sobre el reglamento, los partidos, las posiciones, las multas o cómo usar el sistema.');
        fetch('/asistente/sugerencias').then(r => r.json()).then(d => chips(d.chips)).catch(() => {});
      }
    }
    setTimeout(() => input.focus(), 0);
  }
  function close() { box.hidden = true; fab.hidden = false; fab.focus(); }

  fab.addEventListener('click', open);
  box.querySelector('[data-bot-close]').addEventListener('click', close);
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden && document.getElementById('palette').hidden) close(); });
})();
