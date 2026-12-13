'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const rand = (a, b) => a + Math.random() * (b - a);
const BAT = new Path2D('M100 30L106 14L110 32C122 34 134 28 138 12C160 20 188 34 198 52C180 48 168 54 164 68C152 60 138 62 132 76C118 68 106 76 100 92C94 76 82 68 68 76C62 62 48 60 36 68C32 54 20 48 2 52C12 34 40 20 62 12C66 28 78 34 90 32L94 14Z');
const accent = () => document.body.classList.contains('detective') ? '57,200,255' : '245,197,24';

function drawBat(ctx, x, y, w, rot = 0, flap = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(w / 200, (w / 200) * flap);
  ctx.translate(-100, -52);
  ctx.fill(BAT);
  ctx.restore();
}

/* Size a canvas to its CSS box, capped at 2x so large screens stay fast. */
function fit(canvas) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [ctx, w, h];
}

/* ---------- effects layer: batarangs, bats, grapple line. Sleeps when empty. ---------- */
const FX = (() => {
  const canvas = $('#fx');
  let [ctx, w, h] = fit(canvas);
  let items = [], running = false, last = 0;
  /* Phones resize while scrolling, so the canvas is only rebuilt when something is about to be drawn on it. */
  const refit = () => { if (canvas.clientWidth !== w || canvas.clientHeight !== h) [ctx, w, h] = fit(canvas); };
  addEventListener('resize', () => { if (running) refit(); });

  function frame(t) {
    const dt = Math.min((t - last) / 16.67, 3);
    last = t;
    ctx.clearRect(0, 0, w, h);
    items = items.filter(it => it(ctx, dt) !== false);
    if (items.length) requestAnimationFrame(frame);
    else { running = false; ctx.clearRect(0, 0, w, h); }
  }
  function add(item) {
    if (calm) return;
    items.push(item);
    if (!running) { refit(); running = true; last = performance.now(); requestAnimationFrame(frame); }
  }
  function spark(x, y) {
    const bits = Array.from({ length: 26 }, () => ({ x, y, vx: rand(-7, 7), vy: rand(-8, 4) }));
    let life = 1;
    add((c, dt) => {
      life -= .035 * dt;
      c.strokeStyle = `rgba(${accent()},${Math.max(life, 0)})`;
      c.lineWidth = 2;
      c.beginPath();
      for (const b of bits) {
        b.vy += .35 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 2, b.y - b.vy * 2);
      }
      c.stroke();
      return life > 0;
    });
  }
  return {
    spark,
    batarang(tx, ty) {
      const sx = rand(0, 1) < .5 ? -40 : w + 40, sy = h + 40;
      const cx = (sx + tx) / 2, cy = Math.min(ty, sy) - 220;
      let p = 0, rot = 0;
      add((c, dt) => {
        p = Math.min(p + .032 * dt, 1);
        rot += .5 * dt;
        const q = 1 - p;
        c.fillStyle = `rgb(${accent()})`;
        drawBat(c, q * q * sx + 2 * q * p * cx + p * p * tx, q * q * sy + 2 * q * p * cy + p * p * ty, 64, rot);
        if (p >= 1) { spark(tx, ty); return false; }
      });
    },
    swarm(n = 70) {
      const bats = Array.from({ length: n }, () => ({
        x: rand(0, w), y: h + rand(20, h), vx: rand(-3, 3), vy: rand(-15, -8), s: rand(24, 100), f: rand(0, 6)
      }));
      add((c, dt) => {
        c.fillStyle = '#000';
        c.strokeStyle = `rgba(${accent()},.5)`;
        let alive = false;
        for (const b of bats) {
          b.x += (b.vx + Math.sin(b.f) * 2) * dt; b.y += b.vy * dt; b.f += .45 * dt;
          if (b.y > -80) alive = true;
          drawBat(c, b.x, b.y, b.s, b.vx * .06, .45 + Math.abs(Math.sin(b.f)));
        }
        return alive;
      });
    },
  };
})();

/* ---------- Gotham sky ---------- */
(() => {
  const canvas = $('#gotham');
  let ctx, w, h, layers = [], rain = [], stars = [];
  const aim = { x: .72, y: .28 }, now = { x: .72, y: .28 };
  let moved = 0, flash = 0, nextFlash = 4000, visible = true, last = 0, raf = 0;

  function skyline(base, color, winAlpha, minW, maxW) {
    const pad = 60, c = document.createElement('canvas');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = (w + pad * 2) * dpr; c.height = h * dpr;
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    for (let x = 0; x < w + pad * 2;) {
      const bw = rand(minW, maxW), bh = h * base * rand(.45, 1.25), top = h - bh;
      g.fillStyle = color;
      g.fillRect(x, top, bw + 1, bh);
      if (Math.random() < .4) {            // gothic spire
        g.beginPath();
        g.moveTo(x + bw * .2, top); g.lineTo(x + bw / 2, top - rand(25, 70)); g.lineTo(x + bw * .8, top);
        g.fill();
      }
      g.fillStyle = `rgba(255,214,110,${winAlpha})`;
      for (let wy = top + 10; wy < h - 8; wy += 14)
        for (let wx = x + 6; wx < x + bw - 8; wx += 11)
          if (Math.random() < .13) g.fillRect(wx, wy, 4, 6);
      x += bw;
    }
    return c;
  }

  function resize() {
    [ctx, w, h] = fit(canvas);
    const small = w < 700;
    if (small) aim.y = now.y = .66;
    layers = [
      { img: skyline(.34, '#0d1320', .28, 30, 80), depth: 14 },
      { img: skyline(.2, '#05070b', .7, 50, 130), depth: 34 }
    ];
    rain = Array.from({ length: small ? 90 : 220 }, () => ({ x: rand(0, w), y: rand(0, h), v: rand(11, 20) }));
    stars = Array.from({ length: 70 }, () => [rand(0, w), rand(0, h * .5), rand(.5, 1.6)]);
    if (calm) draw(0, 0);
  }

  /* A caped watcher on a foreground rooftop, drawn 100 units tall with the feet at 0,0. */
  function watcher(t, col) {
    if (w < 1000) return;
    const x = w * .84, y = h * .8, s = h * .0023;
    ctx.fillStyle = '#030509';
    ctx.fillRect(x - 90, y, 180, h - y);
    ctx.fillRect(x - 102, y, 204, 10);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const a = Math.sin(t / 520) * 6, b = Math.sin(t / 330 + 1) * 8, c = Math.cos(t / 410) * 5;
    const cape = new Path2D();
    cape.moveTo(-9, -74);
    cape.bezierCurveTo(-30, -68 + c / 2, -48 + a, -40, -84 + b, -17 + c);
    cape.quadraticCurveTo(-60 + a, -22, -52 + a, -2);
    cape.quadraticCurveTo(-39, -19 + c, -25 + c, 0);
    cape.quadraticCurveTo(-10, -17, 6, -1);
    cape.quadraticCurveTo(15, -13, 23, -1);
    cape.bezierCurveTo(24, -30, 24, -56, 20, -66);
    cape.quadraticCurveTo(15, -72, 9, -74);
    cape.closePath();
    const head = new Path2D('M-10-72L-6-77L-8-85L-8-98L-3-90Q0-91 3-90L8-98L8-85L6-77L10-72Z');
    ctx.strokeStyle = `rgba(${col},.8)`;
    ctx.lineWidth = 2.4 / s;
    ctx.stroke(cape); ctx.stroke(head);    // outline first, so the fills hide the inner seams
    ctx.fill(cape); ctx.fill(head);
    ctx.restore();
  }

  function draw(t, dt) {
    // with no pointer input the searchlight sweeps on its own
    if (!calm && t - moved > 3500) { aim.x = .66 + Math.sin(t / 2600) * .2; aim.y = (w < 700 ? .66 : .25) + Math.cos(t / 3100) * (w < 700 ? .03 : .08); }
    now.x += (aim.x - now.x) * Math.min(.07 * dt, 1);
    now.y += (aim.y - now.y) * Math.min(.07 * dt, 1);
    const col = accent();

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#05070b'); sky.addColorStop(1, '#17203a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#8b95a9';
    for (const [x, y, r] of stars) ctx.fillRect(x, y, r, r);

    if (t > nextFlash) { flash = 1; nextFlash = t + rand(6000, 14000); }
    if (flash > 0) {
      ctx.fillStyle = `rgba(190,205,255,${flash * .22})`;
      ctx.fillRect(0, 0, w, h);
      flash -= .06 * dt;
    }

    const sx = now.x * w, sy = now.y * h, r = Math.min(w, h) * .17;
    const ox = w * .62, oy = h;
    const a = Math.atan2(sy - oy, sx - ox) + Math.PI / 2;
    const beam = ctx.createLinearGradient(ox, oy, sx, sy);
    beam.addColorStop(0, `rgba(${col},.32)`); beam.addColorStop(1, `rgba(${col},.07)`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(ox - 8, oy);
    ctx.lineTo(sx - Math.cos(a) * r, sy - Math.sin(a) * r * .65);
    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r * .65);
    ctx.lineTo(ox + 8, oy);
    ctx.fill();

    const glow = ctx.createRadialGradient(sx, sy, r * .2, sx, sy, r * 1.5);
    glow.addColorStop(0, `rgba(${col},.95)`); glow.addColorStop(.55, `rgba(${col},.75)`); glow.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.5, r, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#080b12';
    drawBat(ctx, sx, sy, r * 1.65);

    for (const l of layers) ctx.drawImage(l.img, -60 - (now.x - .5) * l.depth, 0, w + 120, h);
    watcher(t, col);

    ctx.strokeStyle = 'rgba(160,185,230,.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of rain) {
      d.y += d.v * dt; d.x -= d.v * .18 * dt;
      if (d.y > h) { d.y = -20; d.x = rand(0, w * 1.2); }
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + 16);
    }
    ctx.stroke();
  }

  function loop(t) {
    const dt = Math.min((t - last) / 16.67, 3) || 1;
    last = t;
    draw(t, dt);
    raf = visible ? requestAnimationFrame(loop) : 0;
  }
  const point = e => {
    const b = canvas.getBoundingClientRect();
    aim.x = (e.clientX - b.left) / b.width;
    aim.y = Math.min((e.clientY - b.top) / b.height, w < 700 ? .75 : .62);
    moved = performance.now();
    if (calm) { now.x = aim.x; now.y = aim.y; draw(0, 0); }
  };
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('click', e => { point(e); FX.batarang(e.clientX, e.clientY); setTimeout(() => { flash = 1; }, 520); });

  let lastW = innerWidth, lastH = innerHeight;
  addEventListener('resize', () => {       // ignore small mobile URL-bar height changes
    if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 130) return;
    lastW = innerWidth; lastH = innerHeight;
    resize();
  });
  resize();
  if (calm) return;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }).observe(canvas);
})();

if (!fine) $('.hint').textContent = 'Tap the sky to aim the signal and throw a batarang';

/* ---------- cursor, scroll progress, reveals, counters ---------- */
if (fine && !calm) {
  const c = $('#cursor');
  let x = 0, y = 0, cx = 0, cy = 0, raf = 0;
  const follow = () => {
    cx += (x - cx) * .25; cy += (y - cy) * .25;
    c.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    raf = Math.abs(x - cx) + Math.abs(y - cy) > .3 ? requestAnimationFrame(follow) : 0;
  };
  addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY;
    c.style.opacity = 1;
    c.classList.toggle('hot', !!e.target.closest('a,button,input,label'));
    if (!raf) raf = requestAnimationFrame(follow);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { c.style.opacity = 0; });
}

addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  $('#progress').style.transform = `scaleX(${max ? scrollY / max : 0})`;
}, { passive: true });

/* Headings decode from random characters, like a computer cracking them. */
function decode(h) {
  const node = h.lastChild;
  if (calm || node.nodeType !== 3) return;
  const text = node.textContent, glyphs = 'ABCDEFGHJKLMNPRSTUVXZ0123456789#%';
  let n = 0;
  h.style.height = `${h.offsetHeight}px`;       // wider random letters must not wrap and push the page down
  h.style.overflow = 'hidden';
  const id = setInterval(() => {
    n += .6;
    node.textContent = [...text].map((ch, i) => i < n || ch === ' ' ? ch : glyphs[Math.random() * glyphs.length | 0]).join('');
    if (n >= text.length) { clearInterval(id); h.style.height = h.style.overflow = ''; }
  }, 28);
}

(() => {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    e.target.classList.add('in');
    if (e.target.tagName === 'H2') decode(e.target);
    const num = $('b[data-count]', e.target);
    if (!num || calm) return;
    const end = +num.dataset.count, dec = +(num.dataset.dec || 0), t0 = performance.now();
    const step = t => {
      const p = Math.max(0, Math.min((t - t0) / 1300, 1));
      num.textContent = (end * (1 - (1 - p) ** 3)).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: .15 });
  $$('.stats div, h2, .sub, .timeline li, .belt, .guide').forEach(el => { el.classList.add('reveal'); io.observe(el); });
})();

(() => {
  if (calm) return;
  const words = ['low-level systems', 'operating systems', 'computer architecture', 'parallel code', 'C++ and Rust'];
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    $('#rot').textContent = words[++i % words.length];
    const h = $('h1');
    h.classList.add('glitch');
    setTimeout(() => h.classList.remove('glitch'), 360);
  }, 3200);
})();

let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}

/* ---------- detective mode ---------- */
function toggleDetective() {
  const on = document.body.classList.toggle('detective');
  $('#detective').setAttribute('aria-pressed', on);
  toast(on ? 'Detective mode on: dashed boxes in each case show where it falls short.' : 'Detective mode off.');
}
$('#detective').addEventListener('click', toggleDetective);
addEventListener('keydown', e => {
  if (e.key.toLowerCase() === 'd' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input')) toggleDetective();
});

/* ---------- case tabs ---------- */
function openCase(name) {
  $$('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.case === name));
  $$('.case').forEach(c => c.classList.toggle('active', c.id === 'case-' + name));
  dispatchEvent(new CustomEvent('caseopen', { detail: name }));
}
$$('.tabs button').forEach(b => b.addEventListener('click', () => openCase(b.dataset.case)));
$$('.next').forEach(b => b.addEventListener('click', () => {
  openCase(b.dataset.next);
  $('.tabs').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
}));

/* ---------- bats and signal ---------- */
(() => {
  $('#buckle').addEventListener('click', () => FX.swarm());
  $('#light').addEventListener('click', e => {
    const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on);
    if (on) FX.swarm(45);
  });
})();

/* ---------- glossary tooltips ---------- */
(() => {
  const tip = $('#tip');
  const hide = () => tip.classList.remove('on');
  const show = el => {
    tip.textContent = el.dataset.tip;
    const r = el.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, document.documentElement.clientWidth - tip.offsetWidth - 8));
    const y = r.top - tip.offsetHeight - 10;
    tip.style.transform = `translate(${x}px,${y < 70 ? r.bottom + 10 : y}px)`;
    tip.classList.add('on');
  };
  $$('.term').forEach(el => {
    ['pointerenter', 'focus', 'click'].forEach(type => el.addEventListener(type, () => show(el)));
    ['pointerleave', 'blur'].forEach(type => el.addEventListener(type, hide));
  });
  addEventListener('scroll', hide, { passive: true });
})();

/* ---------- spotlight glow, 3D tilt, current section in the nav ---------- */
if (fine && !calm) {
  $$('.glow').forEach(el => el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));
  $$('.tilt').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      el.style.transform = `perspective(700px) rotateX(${-y * 10}deg) rotateY(${x * 10}deg) translateY(-4px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}
(() => {
  const links = $$('nav a');
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle('here', a.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(a => io.observe($(a.getAttribute('href'))));
})();

/* ---------- phone menu ---------- */
(() => {
  const btn = $('#menu'), header = $('header');
  const set = open => { header.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
  btn.addEventListener('click', () => set(!header.classList.contains('open')));
  $$('nav a, .brand').forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  addEventListener('scroll', () => set(false), { passive: true });
})();

/* ---------- keep the evidence panel in view, but only when all of it fits ---------- */
(() => {
  const sides = $$('.side');
  const update = () => sides.forEach(s => s.classList.toggle('pin', innerWidth > 900 && s.offsetHeight > 0 && s.offsetHeight <= innerHeight - 80));
  const watch = new ResizeObserver(update);
  sides.forEach(s => watch.observe(s));
  addEventListener('resize', update);
})();
