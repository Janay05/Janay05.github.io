'use strict';
/* The descent, the utility belt and page transitions. Uses helpers from app.js. */

/* ---------- jump between sections behind a closing bat-signal ---------- */
let jumping = false;
function jumpTo(target, x = innerWidth / 2, y = innerHeight / 2) {
  if (jumping) return;
  const land = () => target.scrollIntoView({ behavior: 'instant' });
  const veil = $('#veil');
  if (calm || !veil.animate) { land(); return; }
  const at = `${x}px ${y}px`;
  jumping = true;
  veil.style.visibility = 'visible';
  const close = veil.animate([{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(150% at ${at})` }], { duration: 380, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
  close.onfinish = () => {
    land();
    const open = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 120, fill: 'forwards' });
    open.onfinish = () => { veil.style.visibility = 'hidden'; close.cancel(); open.cancel(); jumping = false; };
  };
}
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const target = $(a.getAttribute('href'));
  if (!target) return;
  e.preventDefault();
  jumpTo(target, e.clientX || innerWidth / 2, e.clientY || 40);
}));

/* ---------- the descent: scroll to rappel down the layers of a computer ---------- */
(() => {
  const root = $('#descent'), shaft = $('#shaft'), rider = $('#rider'), rocks = $('#rocks');
  const stage = $('.stage', root), floors = $$('.floor', shaft), stops = $$('#gauge button');
  const last = floors.length - 1;
  let shown = 0, goal = 0, raf = 0, active = -1;

  /* Measured against the stage, not the window: a phone's window height changes as its address bar slides. */
  const travel = () => root.offsetHeight - stage.offsetHeight;
  const progress = () => Math.max(0, Math.min(1, -root.getBoundingClientRect().top / travel()));
  function paint() {
    const speed = goal - shown;
    shown = calm || Math.abs(speed) < .0004 ? goal : shown + speed * .12;
    shaft.style.transform = `translate3d(0,${-shown * last * 100 / floors.length}%,0)`;
    rocks.style.transform = `translate3d(0,${-(shown * last * 260) % 160}px,0)`;
    rider.style.transform = `rotate(${Math.max(-14, Math.min(14, speed * 220))}deg)`;
    $('#depth').textContent = `${Math.round(shown * 100)}`;
    const now = Math.round(shown * last);
    if (now !== active) {
      active = now;
      floors.forEach((f, i) => f.classList.toggle('lit', i === now));
      stops.forEach((s, i) => s.classList.toggle('on', i === now));
    }
    raf = shown === goal ? 0 : requestAnimationFrame(paint);
  }
  const kick = () => { goal = progress(); if (!raf) raf = requestAnimationFrame(paint); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  kick();
  stops.forEach((s, i) => s.addEventListener('click', () => {
    const top = root.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + travel() * i / last, behavior: calm ? 'auto' : 'smooth' });
  }));
  $$('[data-open]', root).forEach(b => b.addEventListener('click', e => {
    openCase(b.dataset.open);
    jumpTo($('.tabs'), e.clientX, e.clientY);
  }));
})();

/* ---------- utility belt ---------- */
(() => {
  const BELT = {
    languages: ['Languages and libraries', [
      ['C', 'The base language for systems work.'],
      ['C++17', 'The Parallel CVRP Solver is written in it.'],
      ['C++20', 'The MPMC Ring Buffer is written in it.'],
      ['Rust', 'The Multi-Core TLB Simulator is written in it.'],
      ['Python', 'Benchmark runners, plots and result checks.'],
      ['JavaScript', 'Used in web projects.'],
      ['Bash', 'Scripts that run long batches of experiments.'],
      ['STL', "C++'s standard containers and algorithms."],
      ['std::thread', 'Running work on several cores in the route solver.'],
      ['OpenMP', 'Parallel loops in C++; the parMDS codebase uses it.'],
      ['Templates and CRTP', 'Choices fixed at compile time in the ring buffer.'],
      ['Serde and Clap', 'Rust libraries for JSON output and command-line options.'],
      ['Matplotlib', 'The charts in the TLB project.']
    ]],
    systems: ['Operating systems, hardware and concurrency', [
      ['Virtual memory', 'How each program gets its own view of memory.'],
      ['Paging and TLBs', 'Translating addresses; the subject of my simulator.'],
      ['Huge pages', 'Modelled their speed gain and wasted space.'],
      ['ASID tagging', 'Keeping translations across program switches.'],
      ['TLB shootdowns', 'Telling other cores to forget an old translation.'],
      ['Memory management', 'Where data lives and who may touch it.'],
      ['Atomics and memory ordering', 'The rules cores follow when sharing data without a lock.'],
      ['Compare-and-swap', 'The instruction threads use to claim a queue slot.'],
      ['Mutexes and condition variables', 'Making threads take turns, or wait for a signal.'],
      ['POSIX threads', 'Used to pin threads to cores on Linux.'],
      ['CPU pinning', 'Keeping each thread on its own core for fair measurements.'],
      ['Cache lines and false sharing', 'Laying data out so cores do not fight over 64-byte blocks.'],
      ['Ring buffers', 'Fixed circular queues.'],
      ['x86-64 and AArch64', 'Intel/AMD and ARM. The queue is cross-compiled for ARM in CI, not yet run on it.']
    ]],
    performance: ['Debugging, measurement and algorithms', [
      ['ThreadSanitizer', 'Finds data races; runs in CI for the queue.'],
      ['AddressSanitizer', 'Finds memory errors.'],
      ['UBSan', 'Finds undefined behaviour.'],
      ['Valgrind', 'Memory checking, and the traces my simulator replays.'],
      ['GDB', 'Stepping through a running or crashed program.'],
      ['Race debugging', 'Nine concurrency and memory bugs fixed in parMDS.'],
      ['Microbenchmarking', 'Timing tiny operations with the processor clock counter.'],
      ['Statistical testing', 'Paired runs and sample sizes, so luck is not reported as a win.'],
      ['Independent verification', 'Recomputing route costs instead of trusting the solver.'],
      ['Cache-aware layout', 'Arranging data the way hardware likes to read it.'],
      ['Graph algorithms', 'Including graph colouring to heal borders in parallel.'],
      ['Combinatorial optimisation', 'Searching huge sets of choices for a good one.'],
      ['Local search', 'Improving a solution one small move at a time.'],
      ['Spatial partitioning', 'Hilbert curves and KD-trees to group nearby points.']
    ]],
    tools: ['Everyday kit', [
      ['Linux', 'Where the CI and benchmark runs happen.'],
      ['WSL', 'Linux inside Windows, on my laptop.'],
      ['Git', 'Version control.'],
      ['GitHub', 'Where the code lives.'],
      ['GitHub Actions', 'Automatic builds and tests on every push.'],
      ['CMake', 'Building C++ projects.'],
      ['Make', 'Building C and C++ projects.'],
      ['GCC', 'C and C++ compiler.'],
      ['Clang', 'Second compiler checked in CI.'],
      ['Cargo', "Rust's build and test tool."],
      ['Docker', 'A repeatable environment for the route solver.'],
      ['AWS EC2', 'Rented machines for some solver runs.']
    ]]
  };
  const list = $('#gadgets');
  let chosen = null;
  function inspect(li, [name, what]) {
    if (chosen) chosen.classList.remove('on');
    chosen = li.firstChild;
    chosen.classList.add('on');
    $('#gName').textContent = name;
    $('#gWhat').textContent = what;
  }
  function show(pouch) {
    const [about, items] = BELT[pouch.dataset.key];
    $$('.pouch').forEach(x => x.classList.toggle('active', x === pouch));
    $('#aboutPouch').textContent = `${about} · ${items.length} gadgets`;
    list.textContent = '';
    items.forEach((item, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.textContent = item[0];
      li.style.animationDelay = `${i * 40}ms`;
      li.append(b);
      list.append(li);
      b.addEventListener('click', () => inspect(li, item));
      b.addEventListener('pointerenter', () => inspect(li, item));
    });
    inspect(list.firstChild, items[0]);
  }
  $$('.pouch').forEach(p => p.addEventListener('click', () => show(p)));
  show($('.pouch.active'));
})();
