/* Nerovique "sugar" edition behaviour: header state, reveal on scroll, active nav,
   free page check and before/after slider. No libraries; everything degrades to plain HTML. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  // 1. Header border once the page scrolls.
  const top = document.querySelector('.top');
  if (top) {
    const onScroll = () => top.classList.toggle('is-scrolled', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  // 2. Reveal on scroll (the one motion). Without IntersectionObserver everything stays visible.
  const items = [...document.querySelectorAll('[data-reveal]')];
  if (!reduce && 'IntersectionObserver' in window && items.length) {
    root.classList.add('js');
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    items.forEach(el => io.observe(el));
    // Safety: never leave content hidden.
    setTimeout(() => items.forEach(el => el.classList.add('is-in')), 4000);
  }

  // 3. Active section in the nav / table of contents.
  const links = [...document.querySelectorAll('.nav a[href^="#"], .toc a[href^="#"]')];
  const targets = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if (targets.length && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-40% 0px -55% 0px' });
    targets.forEach(t => spy.observe(t));
  }

  // 12. Free page check: ten questions, score out of 100, three weakest chapters. Nothing leaves the browser.
  const check = document.querySelector('[data-check]');
  if (check) {
    const qs = [...check.querySelectorAll('.q')];
    const ring = check.querySelector('[data-ring]');
    const C = 2 * Math.PI * 52;
    const out = s => check.querySelector(s);
    const notes = {
      1: 'Find the step where shoppers leave before changing anything else.',
      2: 'Help shoppers pick between similar products without opening every page.',
      3: 'Answer size, fit and compatibility before the shopper has to ask.',
      4: 'Show scale, detail and use, and put the specs in plain text.',
      5: 'Make who you are, how to reach you and how returns work easy to find.',
      6: 'Show the full cost to the door before checkout.',
      7: 'Make reordering on a phone take a few taps.',
      8: 'Walk through your own checkout on a phone and note every stop.',
      9: 'Write down what you expect from a change, then check it on a set date.',
      10: 'Say what the product is, who it is for and why it is worth the price, backed by facts.'
    };
    const update = () => {
      let sum = 0, answered = 0;
      const byCh = new Map();
      qs.forEach((q, i) => {
        const v = q.querySelector('input:checked');
        q.classList.toggle('is-answered', !!v);
        const val = v ? +v.value : null;
        if (v) { answered++; sum += val; }
        const ch = +q.dataset.ch;
        const cur = byCh.get(ch) || { ch, title: q.dataset.title, val: 0, n: 0, order: i, missing: 0 };
        cur.val += val ?? 0; cur.n++; if (val === null) cur.missing++;
        byCh.set(ch, cur);
      });
      out('[data-progress]').textContent = answered + ' of 10 answered';
      const done = answered === qs.length;
      const score = Math.round(sum / (qs.length * 2) * 100);
      out('[data-score]').textContent = done ? score : '–';
      ring.style.strokeDashoffset = done ? (C * (1 - score / 100)).toFixed(1) : C.toFixed(1);
      out('[data-result]').hidden = !done;
      if (!done) return;
      out('[data-verdict]').textContent = score >= 85 ? 'Your page already covers most of the checks.' : score >= 55 ? 'A solid base with clear gaps to close.' : 'Several basics are missing. Start with the chapters below.';
      const weak = [...byCh.values()].map(c => ({ ...c, r: c.val / (c.n * 2) })).filter(c => c.r < 1)
        .sort((a, b) => a.r - b.r || a.order - b.order).slice(0, 3);
      const list = out('[data-weak]');
      list.replaceChildren(...(weak.length ? weak : [{ ch: 12, title: 'Which fifteen checks come first?', all: true }]).map(c => {
        const li = document.createElement('li'); const b = document.createElement('b');
        b.textContent = 'Chapter ' + c.ch + ' · ' + c.title; li.append(b, c.all ? 'You answered yes to all ten. Chapter twelve runs a deeper fifteen-check audit to find what to fix next.' : notes[c.ch]);
        return li;
      }));
    };
    check.addEventListener('change', update);
    check.addEventListener('submit', e => e.preventDefault());
    check.querySelector('[data-check-reset]').addEventListener('click', () => { check.reset(); update(); qs[0].querySelector('input').focus(); });
    ring.style.strokeDasharray = C.toFixed(1);
    update();
  }

  // 13. Before / after slider. Pointer events drive dragging (mouse, touch, pen) on the whole picture;
  //     the hidden range input keeps keyboard and screen-reader control.
  document.querySelectorAll('[data-ba]').forEach(ba => {
    const r = ba.querySelector('.ba-range');
    const stage = ba.querySelector('.ba-stage');
    const set = () => ba.style.setProperty('--pos', r.value + '%');
    const fromX = x => {
      const b = stage.getBoundingClientRect();
      r.value = Math.round(Math.max(0, Math.min(1, (x - b.left) / b.width)) * 100);
      set();
    };
    let dragging = false;
    stage.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('[data-ba-show]')) return;
      dragging = true; stage.classList.remove('is-anim'); stage.classList.add('is-dragging');
      stage.setPointerCapture(e.pointerId); fromX(e.clientX);
    });
    stage.addEventListener('pointermove', e => { if (dragging) fromX(e.clientX); });
    const stop = e => { if (!dragging) return; dragging = false; stage.classList.remove('is-dragging'); try { stage.releasePointerCapture(e.pointerId); } catch (_) {} };
    stage.addEventListener('pointerup', stop);
    stage.addEventListener('pointercancel', stop);
    stage.addEventListener('lostpointercapture', () => { dragging = false; stage.classList.remove('is-dragging'); });
    r.addEventListener('input', () => { stage.classList.remove('is-anim'); set(); });
    ba.querySelectorAll('[data-ba-show]').forEach(btn => btn.addEventListener('click', () => {
      stage.classList.toggle('is-anim', !reduce); r.value = btn.dataset.baShow; set();
    }));
    set();
  });
})();
