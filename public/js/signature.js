// Firma trazada con el dedo o el mouse. Cada .sig tiene un canvas, un input oculto y un botón "Borrar".
(function () {
  document.querySelectorAll('.sig').forEach(box => {
    const canvas = box.querySelector('canvas');
    const field = box.querySelector('input[type=hidden]');
    const clearBtn = box.querySelector('[data-sig-clear]');
    const status = box.querySelector('[data-sig-status]');
    const ctx = canvas.getContext('2d');
    let drawing = false, dirty = false, last = null;

    function fit() {
      const ratio = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const snapshot = dirty ? canvas.toDataURL() : null;
      canvas.width = w * ratio; canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0f1f19';
      const src = snapshot || canvas.dataset.src;
      if (src) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, w, h); img.src = src; }
    }
    const pt = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    canvas.addEventListener('pointerdown', e => { drawing = true; last = pt(e); canvas.setPointerCapture(e.pointerId); e.preventDefault(); });
    canvas.addEventListener('pointermove', e => {
      if (!drawing) return;
      const p = pt(e);
      ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      last = p; dirty = true;
    });
    const end = () => {
      if (!drawing) return;
      drawing = false;
      if (dirty) { field.value = canvas.toDataURL('image/png'); box.classList.add('signed'); if (status) status.textContent = 'Firma lista'; }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', end);

    if (clearBtn) clearBtn.addEventListener('click', () => {
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      canvas.dataset.src = ''; dirty = false;
      field.value = 'CLEAR'; box.classList.remove('signed'); if (status) status.textContent = 'Sin firma';
    });

    fit();
    window.addEventListener('resize', () => { if (!drawing) fit(); });
  });
})();
