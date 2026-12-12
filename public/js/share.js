// Tarjetas para compartir (WhatsApp / redes): se dibujan en un canvas y salen como imagen PNG.
(function () {
  const W = 1080, H = 1350;
  const EM = '#08261a', EM2 = '#0d3624', EM7 = '#1b7d3b', AM = '#ffd21f', MUTE = '#8dbba0';
  const D = '"Big Shoulders Display", "Arial Narrow", sans-serif', B = '"Schibsted Grotesk", system-ui, sans-serif';

  async function fonts() {
    try { await Promise.all(['800 80px "Big Shoulders Display"', '500 40px "Schibsted Grotesk"', '700 40px "Schibsted Grotesk"'].map(f => document.fonts.load(f))); } catch (e) { /* usa la tipografía de respaldo */ }
  }

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

  function background(ctx) {
    ctx.fillStyle = EM; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, H * 1.05, 60, W / 2, H * 1.05, H * .8);
    g.addColorStop(0, '#1d5c3c'); g.addColorStop(1, 'rgba(10,18,48,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(190,205,255,.1)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W / 2, H / 2 + 40, 190, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, H / 2 + 40); ctx.lineTo(W, H / 2 + 40); ctx.stroke();
    ctx.fillStyle = AM; ctx.fillRect(0, 0, W, 16);
  }

  function crest(ctx, cx, cy, r, color, text) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.round(r * .78)}px ${D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy + r * .04);
  }

  function wrap(ctx, text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(' '); let line = ''; const lines = [];
    words.forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
    lines.push(line);
    lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lh));
    return Math.min(lines.length, maxLines);
  }

  function header(ctx, d, rightText) {
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = MUTE; ctx.font = `600 30px ${B}`; ctx.fillText('LIGA DEPORTIVA BARRIAL', 70, 100);
    ctx.fillStyle = '#fff'; ctx.font = `700 76px ${D}`; ctx.fillText('EL MIRADOR', 70, 172);
    ctx.textAlign = 'right'; ctx.fillStyle = AM; ctx.font = `700 40px ${D}`; ctx.fillText(rightText, W - 70, 100);
    ctx.fillStyle = MUTE; ctx.font = `500 30px ${B}`; ctx.fillText(d.sub || '', W - 70, 150);
  }

  function footer(ctx, d) {
    ctx.textAlign = 'left'; ctx.fillStyle = MUTE; ctx.font = `500 28px ${B}`; ctx.fillText(d.footer || '', 70, H - 62);
    ctx.textAlign = 'right'; ctx.fillStyle = AM; ctx.font = `700 30px ${D}`; ctx.fillText('GESTOR PRO', W - 70, H - 62);
  }

  async function matchCard(d) {
    await fonts();
    const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
    background(ctx); header(ctx, d, d.category);

    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `700 34px ${D}`;
    rr(ctx, W / 2 - 150, 240, 300, 62, 31); ctx.fillStyle = d.played ? EM7 : 'rgba(255,255,255,.12)'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText((d.played ? 'FINAL · ' : 'PROGRAMADO · ') + 'FECHA ' + d.round, W / 2, 272);

    crest(ctx, 205, 470, 100, d.home.color, d.home.initials);
    crest(ctx, 875, 470, 100, d.away.color, d.away.initials);
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff'; ctx.font = `700 52px ${D}`; ctx.textAlign = 'center';
    wrap(ctx, d.home.name, 205, 640, 330, 56, 2); wrap(ctx, d.away.name, 875, 640, 330, 56, 2);

    ctx.fillStyle = AM; ctx.textBaseline = 'middle';
    if (d.played) {
      ctx.font = `700 250px ${D}`; ctx.fillText(String(d.home.goals), 425, 490); ctx.fillText(String(d.away.goals), 655, 490);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `500 160px ${D}`; ctx.fillText('–', 540, 476);
    } else {
      ctx.font = `700 150px ${D}`; ctx.fillText('VS', 540, 480);
    }

    ctx.textBaseline = 'alphabetic';
    // Goleadores
    const col = (x, list) => {
      ctx.textAlign = 'center'; let y = 860;
      list.slice(0, 6).forEach(s => { ctx.fillStyle = '#fff'; ctx.font = `600 38px ${B}`; ctx.fillText(`${s.name}${s.goals > 1 ? '  ×' + s.goals : ''}`, x, y); y += 52; });
    };
    if (d.played && (d.home.scorers.length || d.away.scorers.length)) {
      ctx.fillStyle = MUTE; ctx.font = `600 28px ${B}`; ctx.textAlign = 'center'; ctx.fillText('GOLES', W / 2, 800);
      col(250, d.home.scorers); col(830, d.away.scorers);
    }
    if (d.when) { ctx.fillStyle = MUTE; ctx.textAlign = 'center'; ctx.font = `500 34px ${B}`; ctx.fillText(d.when, W / 2, 1150); }
    footer(ctx, d);
    return c;
  }

  async function tableCard(d) {
    await fonts();
    const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d');
    background(ctx); header(ctx, d, 'POSICIONES');
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `700 54px ${D}`; ctx.fillText(d.category, 70, 250);
    const rows = d.rows.slice(0, 12); const top = 290, rh = Math.min(78, Math.floor(900 / Math.max(rows.length, 1)));
    ctx.fillStyle = MUTE; ctx.font = `600 24px ${B}`; ctx.textAlign = 'right';
    [[740, 'PJ'], [850, 'DG'], [990, 'PTS']].forEach(([x, t]) => ctx.fillText(t, x, top + 18));
    rows.forEach((r, i) => {
      const y = top + 40 + i * rh;
      rr(ctx, 60, y, W - 120, rh - 8, 16); ctx.fillStyle = 'rgba(26,42,99,.85)'; ctx.fill();
      const zone = r.zone === 'dir' ? EM7 : r.zone === 'acc' ? AM : r.zone === 'rel' ? '#7a2a1d' : 'rgba(255,255,255,.1)';
      rr(ctx, 74, y + 10, 46, rh - 28, 10); ctx.fillStyle = zone; ctx.fill();
      ctx.fillStyle = r.zone === 'acc' ? EM : '#fff'; ctx.font = `700 32px ${D}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(r.pos), 97, y + (rh - 8) / 2);
      crest(ctx, 170, y + (rh - 8) / 2, 24, r.color, r.initials);
      ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `700 36px ${D}`;
      let name = r.name; while (ctx.measureText(name).width > 440 && name.length > 4) name = name.slice(0, -2); if (name !== r.name) name += '…';
      ctx.fillText(name, 215, y + (rh - 8) / 2);
      ctx.textAlign = 'right'; ctx.font = `600 32px ${B}`; ctx.fillStyle = '#d6ebdc';
      ctx.fillText(String(r.pj), 740, y + (rh - 8) / 2); ctx.fillText((r.gd > 0 ? '+' : '') + r.gd, 850, y + (rh - 8) / 2);
      ctx.fillStyle = AM; ctx.font = `700 44px ${D}`; ctx.fillText(String(r.pts), 990, y + (rh - 8) / 2);
    });
    ctx.textBaseline = 'alphabetic'; footer(ctx, d);
    return c;
  }

  async function deliver(canvas, name, text) {
    const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  document.addEventListener('click', async e => {
    const btn = e.target.closest('[data-share]');
    if (!btn) return;
    const node = document.getElementById(btn.dataset.share);
    if (!node) return;
    const d = JSON.parse(node.textContent);
    const label = btn.innerHTML; btn.disabled = true; btn.textContent = 'Creando imagen…';
    try {
      const canvas = d.type === 'table' ? await tableCard(d) : await matchCard(d);
      const text = d.type === 'table' ? `Tabla de posiciones · ${d.category} · Liga El Mirador` : `${d.home.name} ${d.home.goals} - ${d.away.goals} ${d.away.name} · Liga El Mirador`;
      await deliver(canvas, (d.type === 'table' ? 'tabla-' : 'resultado-') + (d.slug || 'el-mirador') + '.png', text);
    } finally { btn.disabled = false; btn.innerHTML = label; }
  });
})();
