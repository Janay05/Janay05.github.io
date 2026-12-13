'use strict';
/* Evidence panels. Every number and code excerpt here comes from a real run or file in the project repos. */

/* ---------- view switching inside each evidence panel ---------- */
$$('.evidence-panel').forEach(panel => {
  $$('.views button', panel).forEach(b => b.addEventListener('click', () => {
    $$('.views button', panel).forEach(x => x.setAttribute('aria-selected', x === b));
    $$('.view', panel).forEach(v => v.classList.toggle('active', v.dataset.view === b.dataset.view));
    dispatchEvent(new CustomEvent('viewopen', { detail: b.dataset.view }));
  }));
});

const bars = (el, rows, max) => {
  el.innerHTML = rows.map(([name, value, label, mine]) =>
    `<div class="bar${mine ? ' me' : ''}"><span>${name}</span><div class="track"><div class="fill" style="transform:scaleX(${value / max})"></div></div><span>${label}</span></div>`).join('');
};

/* ---------- CVRP: the real routes ---------- */
(() => {
  const canvas = $('#map'), info = $('#mapInfo'), wrap = canvas.parentElement;
  let data = null, points, routes, ctx, w, h, base, scale, ox, oy, zoom = null, picked = -1, pinned = false, drawn = 0, width = 0;
  const IDLE = 'Point at a delivery area to see one truck. Click to keep it selected.';

  const decode = b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    return new Uint16Array(bytes.buffer);
  };
  const colour = i => `hsl(${(i * 137.5) % 360} 75% 62%)`;
  const X = i => ox + points[2 * i] / 65535 * scale;
  const Y = i => oy + points[2 * i + 1] / 65535 * scale;

  function layout() {
    [ctx, w, h] = fit(canvas);
    const full = Math.min((w - 20) / data.w, (h - 20) / data.h);
    scale = full * (zoom ? 5 : 1);
    ox = zoom ? w / 2 - zoom.x * scale : (w - data.w * scale) / 2;
    oy = zoom ? h / 2 - zoom.y * scale : (h - data.h * scale) / 2;
    base = document.createElement('canvas');
    base.width = canvas.width; base.height = canvas.height;
  }
  function trace(g, route) {
    g.beginPath();
    g.moveTo(X(0), Y(0));
    for (const c of route) g.lineTo(X(c), Y(c));
    g.closePath();
    g.stroke();
  }
  /* Routes are added to an off-screen layer a batch at a time, so the page never stalls. */
  function paint(from, to) {
    const g = base.getContext('2d');
    const dpr = base.width / w;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = from; i < to; i++) {
      const r = routes[i];
      g.strokeStyle = g.fillStyle = colour(i);
      g.globalAlpha = .07;                       // the drive out from the warehouse and back
      g.lineWidth = .5;
      g.beginPath();
      g.moveTo(X(r[0]), Y(r[0])); g.lineTo(X(0), Y(0)); g.lineTo(X(r[r.length - 1]), Y(r[r.length - 1]));
      g.stroke();
      g.globalAlpha = 1;                         // the deliveries themselves
      g.lineWidth = zoom ? 1.3 : .9;
      g.beginPath();
      r.forEach((c, k) => k ? g.lineTo(X(c), Y(c)) : g.moveTo(X(c), Y(c)));
      g.stroke();
      for (const c of r) g.fillRect(X(c) - .8, Y(c) - .8, 1.6, 1.6);
    }
  }
  function show() {
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = picked < 0 ? 1 : .35;
    ctx.drawImage(base, 0, 0, w, h);
    ctx.globalAlpha = 1;
    if (picked >= 0) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      trace(ctx, routes[picked]);
      ctx.fillStyle = '#fff';
      for (const c of routes[picked]) ctx.fillRect(X(c) - 2, Y(c) - 2, 4, 4);
    }
    ctx.fillStyle = '#f5c518';
    drawBat(ctx, X(0), Y(0), 30);
  }
  function build(animate) {
    layout();
    if (!animate || calm) { paint(0, routes.length); drawn = routes.length; show(); return; }
    drawn = 0;
    const layer = base;
    const step = () => {
      if (layer !== base) return;
      const next = Math.min(routes.length, drawn + 14);
      paint(drawn, next);
      drawn = next;
      show();
      info.textContent = `Drawing route ${drawn} of ${routes.length}…`;
      if (drawn < routes.length) requestAnimationFrame(step);
      else choose(picked);
    };
    step();
  }
  function start() {
    data = window.VDA;
    points = decode(data.points);
    routes = [[]];
    for (const v of decode(data.seq)) v ? routes[routes.length - 1].push(v) : routes.push([]);
    routes.pop();
    wrap.classList.remove('loading');
    if (!canvas.clientWidth) return;        // hidden right now; drawn when it is shown
    width = canvas.clientWidth;
    build(true);
  }
  function nearest(e, reach) {
    const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    let best = -1, dist = reach * reach;
    routes.forEach((r, i) => {
      for (const c of r) {
        const d = (X(c) - x) ** 2 + (Y(c) - y) ** 2;
        if (d < dist) { dist = d; best = i; }
      }
    });
    return best;
  }
  function choose(i) {                            // -1 brings back the full map
    picked = i;
    info.textContent = i < 0 ? IDLE : `Truck ${i + 1} of ${routes.length}: ${routes[i].length} customers, starting and ending at the warehouse.`;
    $('#showAll').hidden = !pinned;
    show();
  }
  const ready = () => data && drawn === routes.length;
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || pinned || !ready()) return;
    const i = nearest(e, 12);
    if (i !== picked) choose(i);
  });
  canvas.addEventListener('pointerleave', () => { if (!pinned && ready() && picked >= 0) choose(-1); });
  canvas.addEventListener('click', e => {
    if (!ready()) return;
    const i = nearest(e, 24);
    pinned = i >= 0 && !(pinned && i === picked);
    choose(pinned ? i : -1);
  });
  $('#showAll').addEventListener('click', () => { pinned = false; choose(-1); });
  $('#zoom').addEventListener('click', e => {
    if (!data) return;
    const c = picked >= 0 ? routes[picked][routes[picked].length >> 1] : 0;
    zoom = zoom ? null : { x: points[2 * c] / 65535, y: points[2 * c + 1] / 65535 };
    e.target.textContent = zoom ? 'Show the whole map' : 'Zoom in 5×';
    build(false);
  });
  /* Redraw whenever the map's box changes size, including when a hidden tab is reopened. */
  new ResizeObserver(() => {
    if (data && canvas.clientWidth && canvas.clientWidth !== width) { width = canvas.clientWidth; build(false); choose(picked); }
  }).observe(canvas);

  /* The route data is only fetched when the map is about to be seen. */
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const script = document.createElement('script');
    script.src = 'routes-data.js';
    script.onload = start;
    script.onerror = () => { wrap.classList.remove('loading'); info.textContent = 'The route data did not load. Reload the page to try again.'; };
    document.body.append(script);
  }, { rootMargin: '300px' });
  io.observe(canvas);
})();

/* ---------- CVRP: ten paired runs on Lazio, final route cost ---------- */
(() => {
  const ours = [3158699259, 3158704359, 3158421658, 3158682554, 3158290725, 3159752908, 3158757890, 3159358952, 3159024154, 3158995823];
  const filo = [3166192457, 3162957143, 3164549287, 3163674562, 3165085253, 3164147177, 3164994602, 3164105668, 3165686350, 3165235632];
  const lo = 3157.5e6, hi = 3167e6, W = 560, H = 270, L = 62, T = 12, B = 30;
  const x = i => L + 20 + i * (W - L - 40) / 9;
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Final route cost for ten runs: my solver is lower than FILO2 in all ten">`;
  for (let v = 3158e6; v <= 3166e6; v += 2e6)
    svg += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${(v / 1e9).toFixed(3)}B</text>`;
  ours.forEach((o, i) => {
    const gap = ((filo[i] - o) / filo[i] * 100).toFixed(2);
    svg += `<g><title>Run ${i + 1}: mine ${o.toLocaleString('en-US')}, FILO2 ${filo[i].toLocaleString('en-US')} (mine ${gap}% cheaper)</title>
      <line class="gap" x1="${x(i)}" x2="${x(i)}" y1="${y(o)}" y2="${y(filo[i])}"/><circle class="theirs" cx="${x(i)}" cy="${y(filo[i])}" r="6"/><circle class="mine" cx="${x(i)}" cy="${y(o)}" r="6"/>
      <text x="${x(i)}" y="${H - 8}" text-anchor="middle">${i + 1}</text></g>`;
  });
  $('#seeds').innerHTML = svg + '</svg>';
})();

/* ---------- ring buffer: measured latency ---------- */
(() => {
  const rows = [
    ['rigtorp SPSC', [72, 69], [93, 93], [118, 121]],
    ['rigtorp MPMC', [83, 86], [98, 107], [131, 135]],
    ['my queue', [118, 118], [131, 138], [149, 145]],
    ['moodycamel', [187, 201], [368, 375], [569, 625]],
    ['mutex + deque', [472, 472], [750, 861], [2888, 2777]]];
  const draw = k => {
    const max = Math.max(...rows.map(r => (r[k][0] + r[k][1]) / 2));
    bars($('#latency'), rows.map(r => [r[0], (r[k][0] + r[k][1]) / 2, `${r[k][0]} / ${r[k][1]}`, r[0] === 'my queue']), max);
  };
  $$('#percentile button').forEach((b, i) => b.addEventListener('click', () => {
    $$('#percentile button').forEach(x => x.setAttribute('aria-pressed', x === b));
    draw(i + 1);
  }));
  draw(1);
})();

/* ---------- ring buffer: backoff under contention ---------- */
(() => {
  const caps = [1, 4, 16, 64, 256, 1024];
  const mine = [[11.6, 7.5], [13.4, 8.3], [19, 13.4], [44.7, 33.3], [53.4, 53.8], [66.9, 65.7]];
  const others = [['moodycamel', [165, 151]], ['mutex + deque', [21.6, 20.9]], ['rigtorp MPMC', [15.4, 12.3]]];
  const set = i => {
    $('#capOut').textContent = caps[i];
    bars($('#bars'), [['my queue', mine[i]], ...others].map(([n, [a, b]], k) => [n, (a + b) / 2, `${a} / ${b}`, k === 0]), 165);
  };
  $('#cap').addEventListener('input', e => set(+e.target.value));
  set(0);
})();

/* ---------- NASDAQ order book: README of github.com/Janay05/itch-book ---------- */
(() => {
  // Millions of messages per second, medians of 5 runs on the morning data.
  const threads = [['1 core, no hand-off', 15.2], ['reader + 1 book thread', 11.6], ['reader + 2', 22.4],
    ['reader + 4', 44.5], ['reader + 6', 60.0]];
  bars($('#bookBars'), threads.map(([n, v], i) => [n, v, v.toFixed(1), i === threads.length - 1]), 60);
  const slots = [['64-byte slots (before)', 11.8], ['16-byte slots (after)', 14.4], ['one-way queue', 15.4]];
  bars($('#slotBars'), slots.map(([n, v], i) => [n, v, v.toFixed(1), i === 1]), 15.4);
})();

/* ---------- TLB simulator: results/data/*.csv in the repo ---------- */
(() => {
  // Saving in cycles per access from ASID labels, by accesses between switches.
  const asid = [['every 100', 48.4], ['every 1,000', 18.7], ['every 10,000', 4.6], ['every 100,000', 1.2], ['every 1,000,000', 0.1]];
  $('#asidBars').innerHTML = '<h5>Program switch…</h5><div></div>';
  bars($('#asidBars div'), asid.map(([n, v], i) => [n, v, `${v}%`, i === 0]), 48.4);

  // Workload, cycles per access with 4 KB pages only, with 2 MB pages, MB of big pages never touched.
  const thp = [['random lookups', 6.42, 1.05, 0], ['pointer chasing', 6.57, 1.25, 0],
    ['streaming', 1.12, 1.01, 0], ['sparse (1 page in 8)', 9.17, 1.09, 54.25]];
  $('#thpTable').innerHTML = '<tr><th>Program</th><th>Small pages only</th><th>With big pages</th><th>Big-page MB never used</th></tr>'
    + thp.map(([n, a, b, w]) => `<tr><td>${n}</td><td style="--v:${(a - 1) / 8.17}">${a.toFixed(2)}</td>`
      + `<td style="--v:${(b - 1) / 8.17}">${b.toFixed(2)}</td><td style="--v:${w / 62}">${w ? w.toFixed(2) + ' of 62' : '0'}</td></tr>`).join('');
})();

/* ---------- parMDS: five fixes, original against corrected ---------- */
(() => {
  const BUGS = [
    ['Lost best answer', 'Every thread compared and overwrote the same two variables with no protection, so a better result could be overwritten by a worse one.',
`#pragma omp parallel for shared(minCost, minRoute)
for (...) {
  ...
  if (aCostRoute.first < minCost) {
    minCost  = aCostRoute.first;
    minRoute = aCostRoute.second;
  }
}`,
`// each thread keeps its own best, then they merge one at a time
#pragma omp critical
{
  if (thread_minCost < global_minCost || ...) {
    global_minCost  = thread_minCost;
    global_minRoute = thread_minRoute;
  }
}`],
    ['Shared tree shuffled', 'All threads shuffled one shared tree while others were walking it, and all drew random numbers from the same hidden state.',
`for (auto &list : mstCopy) {
  std::shuffle(list.begin(), list.end(),
               std::default_random_engine(rand()));
}`,
`auto local_mst = mstCopy;          // private copy per thread
for (auto &list : local_mst)
  std::shuffle(list.begin(), list.end(), local_rng);`],
    ['Heap corruption', 'Several threads appended to one std::vector at once.',
`#pragma omp parallel for
for (...) {
  ...
  postprocessed_final_routes.push_back(postprocessed_route2);
}`,
`std::vector<std::vector<node_t>> postprocessed_final_routes(nroutes);
#pragma omp parallel for schedule(static)
for (unsigned zzz = 0; zzz < nroutes; ++zzz) {
  ...
  postprocessed_final_routes[zzz] = (cost2 < cost3) ? route2 : route3;
}`],
    ['Stack overflow', 'A recursive tree walk ran out of stack on large inputs.',
`void ShortCircutTour(...) {
  visited[u] = true;
  out.push_back(u);
  for (auto e : g[u])
    if (!visited[e.to])
      ShortCircutTour(g, visited, e.to, out);
}`,
`std::stack<node_t> s;
s.push(start);
while (!s.empty()) {
  node_t u = s.top(); s.pop();
  if (!visited[u]) {
    visited[u] = true;
    out.push_back(u);
    for (auto it = g[u].rbegin(); it != g[u].rend(); ++it)
      if (!visited[it->to]) s.push(it->to);
  }
}`],
    ['95% of the search missing', 'The loop stepped by the thread count, even though OpenMP already splits the iterations between threads. With 20 threads, 100,000 attempts became 5,000.',
`#pragma omp parallel for ... num_threads(PARLIMIT)
for (int i = 0; i < 100000; i += PARLIMIT) {`,
`#pragma omp for schedule(static)
for (int i = 0; i < 100000; i++) {`]];
  const list = $('#bugList');
  const show = i => {
    $$('button', list).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    $('#bugWhy').textContent = BUGS[i][1];
    $('#bugBefore').textContent = BUGS[i][2];
    $('#bugAfter').textContent = BUGS[i][3];
  };
  BUGS.forEach(([name], i) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.addEventListener('click', () => show(i));
    list.append(b);
  });
  show(0);
})();
