(function () {
  const slides = Array.from(document.querySelectorAll('.slide'));
  if (!slides.length) return;
  const seconds = Number(document.body.dataset.seconds || 11);
  const dots = document.getElementById('dots');
  const bar = document.getElementById('progress');
  let i = Number(sessionStorage.getItem('tvSlide') || 0) % slides.length;
  let timer = null, paused = false;

  slides.forEach((s, n) => {
    const d = document.createElement('span');
    d.textContent = s.dataset.title;
    d.addEventListener('click', () => go(n));
    dots.appendChild(d);
  });

  function go(n) {
    i = (n + slides.length) % slides.length;
    sessionStorage.setItem('tvSlide', i);
    slides.forEach((s, k) => s.classList.toggle('active', k === i));
    Array.from(dots.children).forEach((d, k) => d.classList.toggle('on', k === i));
    bar.classList.remove('run'); void bar.offsetWidth;
    bar.style.setProperty('--dur', seconds + 's');
    bar.classList.add('run');
    clearTimeout(timer);
    if (!paused) timer = setTimeout(() => go(i + 1), seconds * 1000);
  }

  function clock() {
    const d = new Date();
    document.getElementById('clock').textContent = d.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
    document.getElementById('today').textContent = d.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  clock(); setInterval(clock, 15000);

  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') go(i + 1);
    else if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === ' ') { e.preventDefault(); paused = !paused; document.body.classList.toggle('paused', paused); if (paused) clearTimeout(timer); else go(i); }
    else if (e.key.toLowerCase() === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  });
  document.addEventListener('dblclick', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); });
  let hide; document.addEventListener('mousemove', () => { document.body.classList.add('show-cursor'); clearTimeout(hide); hide = setTimeout(() => document.body.classList.remove('show-cursor'), 2500); });

  // Se recarga sola cada 90 s para traer resultados nuevos, recordando en qué diapositiva iba.
  setTimeout(() => location.reload(), 90000);
  go(i);
})();
