(() => {
  const deck = document.querySelector('.workshow');
  const panels = [...deck.querySelectorAll('.panel')];
  const tabs = [...deck.querySelectorAll('.worktabs [aria-pressed]')];
  const toggle = deck.querySelector('.playback');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0, start, playing = !motion.matches, visible = true;
  let reducedTimer;
  function sync() {
    const running = playing && visible && !document.hidden;
    clearTimeout(reducedTimer);
    if (running && motion.matches) reducedTimer = setTimeout(() => show(current+1,true), 9000);
    deck.classList.toggle('running', running);
    deck.querySelector('.panels').setAttribute('aria-live', running ? 'off' : 'polite');
    const vi = document.documentElement.lang === 'vi';
    toggle.setAttribute('aria-label', playing ?
      (vi ? 'Tạm dừng trình chiếu' : 'Pause slideshow') :
      (vi ? 'Phát trình chiếu' : 'Play slideshow'));
    toggle.querySelector('path').setAttribute('d', playing ?
      'M5 3h3v14H5zm7 0h3v14h-3z' : 'M5 2l13 8-13 8z');
  }
  function show(index, auto = false) {
    if (!auto) playing = false;
    sync();
    deck.style.setProperty('--travel', index < current ? '-36px' : '36px');
    current = (index + panels.length) % panels.length;
    panels.forEach((panel,i) => {
      panel.hidden = i !== current;
      tabs[i].setAttribute('aria-pressed', String(i === current));
    });
    deck.querySelector('.position').textContent = '0' + (current + 1) + ' / 03';
  }
  toggle.onclick = () => { playing = !playing; sync(); };
  tabs.forEach((tab,i) => {
    tab.onclick = () => show(i);
    tab.onanimationend = e => {
      if (e.animationName === 'timeline' && playing && current === i) show(i+1,true);
    };
  });
  deck.querySelector('.switcher button').onclick = () => show(current - 1);
  deck.querySelector('.switcher button:last-child').onclick = () => show(current + 1);
  deck.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1));
    if (tabs.includes(event.target) || event.target.closest('.panel')) tabs[current].focus();
  };
  deck.onfocusin = e => {
    if (e.target.closest('.panel')) { playing = false; sync(); }
  };
  deck.ontouchstart = event => start = event.touches[0];
  deck.ontouchend = event => {
    const end = event.changedTouches[0], dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY))) show(current - Math.sign(dx));
  };
  motion.onchange = () => { playing = !motion.matches; sync(); };
  document.addEventListener('visibilitychange',sync);
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  sync();
  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(deck);
  // Only replay after a complete exit. Keep the selected slide and its timer.
  const visited = new WeakSet();
  const active = new WeakMap();
  const reveal = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      if (motion.matches) continue;
      if (target === deck || target.id === 'top') {
        if (visited.has(target)) {
          // CSS animations with backwards fill disappear from getAnimations()
          // after completion. Recreate only the entrance animations.
          const parts = target.querySelectorAll(target === deck
            ? '.panel:not([hidden]), .panel:not([hidden]) :is(.forecast-pair span,.result,.examples img)'
            : '.name, .discipline, .under > *, .profileart, .school');
          parts.forEach(el => el.style.animationName = 'none');
          void target.offsetWidth;
          parts.forEach(el => el.style.removeProperty('animation-name'));
        }
        visited.add(target);
        continue;
      }
      active.get(target)?.cancel();
      active.set(target, target.animate([
        {opacity:0,translate:'0 24px'}, {opacity:1,translate:'0 0'}
      ], {duration:650, easing:'cubic-bezier(.2,.8,.25,1)'}));
    }
  });
  document.querySelectorAll('#top, .workshow, .bento .tile, .row > *, section > h2, .overview, .filter, #notes-track, .entry, .skills, .reach, .lead-in, .topic-filter').forEach(el => reveal.observe(el));
})();
