(() => {
  const track = document.querySelector('#notes-track');
  const cards = [...track.children];
  const controls = document.querySelector('.sl-arrows');
  const toggle = controls.querySelector('.sl-play');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reduced.matches, visible = false, touching = false;
  let first = 0, period = 0, step = 0, last = 0, residual = 0, frame, delay;
  function label() {
    const vi = document.documentElement.lang === 'vi';
    const text = playing ? (vi ? 'Tạm dừng bài viết' : 'Pause articles')
                         : (vi ? 'Phát tiếp bài viết' : 'Play articles');
    toggle.title = text;
    toggle.setAttribute('aria-label',text);
    toggle.querySelector('path').setAttribute('d',playing ?
      'M5 3h3v14H5zm7 0h3v14h-3z' : 'M5 2l13 8-13 8z');
  }
  function wrap() {
    if (!period) return;
    const x = track.scrollLeft;
    if (x < first - 0.5 || x >= first + period - 0.5)
      track.scrollLeft = first + ((x - first + 0.5) % period + period) % period - 0.5;
  }
  function advance(now) {
    if (last) {
      residual += Math.min(now - last, 64) * 0.032; // 32 CSS pixels per second
      const dx = Math.floor(residual);
      if (dx) {
        track.scrollLeft += dx;
        residual -= dx;
        wrap();
      }
    }
    last = now;
    frame = requestAnimationFrame(advance);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && playing && period && !touching && !delay &&
        !document.hidden && !track.matches(':focus-visible') && !track.querySelector(':focus-visible')) {
      frame = requestAnimationFrame(advance);
    }
  }
  // Keep native swipe and keyboard scrolling. Only duplicate enough cards to cover
  // the edges, and keep those copies out of the tab order and accessibility tree.
  function layout() {
    track.querySelectorAll('[data-copy]').forEach(node => node.remove());
    const items = cards.filter(card => !card.hidden);
    period = first = residual = 0;
    track.scrollLeft = 0;
    controls.hidden = items.length < 2 || track.scrollWidth <= track.clientWidth + 1;
    if (!controls.hidden) {
      const gap = parseFloat(getComputedStyle(track).columnGap);
      step = items[0].getBoundingClientRect().width + gap;
      const count = Math.min(items.length, Math.ceil(track.clientWidth / step) + 1);
      function copy(el) {
        const clone = el.cloneNode(true);
        clone.dataset.copy = '';
        clone.setAttribute('aria-hidden','true');
        clone.querySelector('a').tabIndex = -1;
        clone.style.removeProperty('--dx');
        clone.style.removeProperty('--dy');
        clone.addEventListener('mousedown',e => e.preventDefault());
        return clone;
      }
      track.prepend(...items.slice(-count).map(copy));
      track.append(...items.slice(0,count).map(copy));
      first = count * step;
      period = items.length * step;
      track.scrollLeft = first;
    }
    sync();
  }
  function hold(ms) {
    clearTimeout(delay);
    delay = setTimeout(() => { delay = 0; wrap(); sync(); }, ms);
    sync();
  }
  function move(direction) {
    if (!period) return;
    playing = false;
    label();
    sync();
    wrap();
    track.scrollBy({left: direction * step, behavior: reduced.matches ? 'instant' : 'smooth'});
  }
  controls.querySelector('.sl-prev').onclick = () => move(-1);
  controls.querySelector('.sl-next').onclick = () => move(1);
  toggle.onclick = () => { playing = !playing; label(); sync(); };
  track.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.target !== track) track.focus({preventScroll:true});
      move(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  track.addEventListener("focusin", sync);
  track.addEventListener("focusout", () => requestAnimationFrame(sync));
  track.addEventListener('touchstart',() => {touching = true; sync();},{passive:true});
  for (const event of ['touchend','touchcancel'])
    track.addEventListener(event,() => {touching = false; hold(1800);},{passive:true});
  track.addEventListener('wheel',e => {
    if (e.deltaX || e.shiftKey) hold(1200);
  },{passive:true});
  document.querySelector('.topic-filter').onclick = e => {
    const chip = e.target.closest('.tchip');
    if (!chip) return;
    document.querySelectorAll('.tchip').forEach(c => c.setAttribute('aria-pressed',String(c === chip)));
    const topic = chip.dataset.topic;
    cards.forEach(card => card.hidden = topic !== 'all' && card.dataset.topic !== topic);
    layout();
  };
  let width;
  new ResizeObserver(() => {
    if (width !== track.clientWidth) { width = track.clientWidth; layout(); }
  }).observe(track);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(track);
  new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('visibilitychange', sync);
  reduced.onchange = () => { playing = !reduced.matches; label(); sync(); };
  label();
})();
