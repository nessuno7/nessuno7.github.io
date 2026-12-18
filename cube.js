// A 3D cube that replays real output from the robot's C++ solver.
// Each run in cube-runs.js is [scramble, solution, [move counts at which the first three stages end]].
(() => {
  const root = document.querySelector('[data-cube]');
  if (!root) return;
  const stage = root.querySelector('.cube-view'), status = root.querySelector('.cube-status');
  const count = root.querySelector('.cube-count'), solveBtn = root.querySelector('[data-solve]');
  const newBtn = root.querySelector('[data-new]');
  const names = ['White cross', 'First two layers', 'Last layer orientation', 'Last layer permutation'];
  const steps = [...root.querySelectorAll('.cube-stages li')];
  const S = 58;
  // CSS y points down, so U is y = -1.
  const faces = { R: ['x', 1, 90], L: ['x', -1, -90], U: ['y', -1, -90], D: ['y', 1, 90], F: ['z', 1, 90], B: ['z', -1, -90] };
  const sides = { R: 'rotateY(90deg)', L: 'rotateY(-90deg)', U: 'rotateX(90deg)', D: 'rotateX(-90deg)', F: '', B: 'rotateY(180deg)' };
  const world = document.createElement('div');
  world.className = 'cube';
  stage.append(world);
  const cubies = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const el = document.createElement('div');
    el.className = 'cubie';
    for (const f in sides) {
      const side = document.createElement('i');
      side.style.transform = `${sides[f]} translateZ(${S / 2}px)`;
      const [axis, layer] = faces[f];
      if ({ x, y, z }[axis] === layer) side.className = f;
      el.append(side);
    }
    world.append(el);
    cubies.push({ el, home: new DOMMatrix().translate(x * S, y * S, z * S), m: null });
  }
  const pos = c => ({ x: Math.round(c.m.m41 / S), y: Math.round(c.m.m42 / S), z: Math.round(c.m.m43 / S) });
  const rot = (axis, deg) => new DOMMatrix().rotateAxisAngle(+(axis === 'x'), +(axis === 'y'), +(axis === 'z'), deg);
  const draw = c => { c.el.style.transform = c.m.toString(); };
  const reset = () => cubies.forEach(c => { c.m = c.home; draw(c); });

  function parse(move) {
    const [axis, layer, deg] = faces[move.at(-1).toUpperCase()];
    const quarter = move[0] === '2' ? 2 : move === move.toUpperCase() ? 1 : -1;
    return { axis, deg: deg * quarter, moving: cubies.filter(c => pos(c)[axis] === layer) };
  }
  function turn(move) {
    const t = parse(move);
    t.moving.forEach(c => { c.m = rot(t.axis, t.deg).multiply(c.m); draw(c); });
  }
  function animate(move, ms, token) {
    const t = parse(move);
    return new Promise(done => {
      let start;
      const frame = now => {
        if (token !== run) return done(false);
        start ??= now;
        const p = Math.min((now - start) / ms, 1), e = p * p * (3 - 2 * p);
        const r = rot(t.axis, t.deg * e);
        t.moving.forEach(c => { c.el.style.transform = r.multiply(c.m).toString(); });
        if (p < 1) return requestAnimationFrame(frame);
        const full = rot(t.axis, t.deg);
        t.moving.forEach(c => { c.m = full.multiply(c.m); draw(c); });
        done(true);
      };
      requestAnimationFrame(frame);
    });
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let run = 0, index = Math.floor(Math.random() * CUBE_RUNS.length), at = 0, playing = false, solution, ends;
  const mark = n => steps.forEach((li, i) => {
    li.classList.toggle('done', n >= ends[i]);
    li.classList.toggle('now', n < ends[i] && (i === 0 || n >= ends[i - 1]));
  });
  const show = () => { count.textContent = `${at} of ${solution.length} moves`; mark(at); };

  function load() {
    run++; playing = false; at = 0;
    const [scramble, sol, marks] = CUBE_RUNS[index];
    solution = sol.split(' '); ends = [...marks, solution.length];
    reset(); scramble.split(' ').forEach(turn); show();
    steps.forEach(li => li.classList.remove('now'));
    status.textContent = 'Scrambled';
    solveBtn.textContent = 'Solve';
  }
  async function play() {
    const token = ++run; playing = true; solveBtn.textContent = 'Pause';
    let said = -1;
    while (at < solution.length) {
      const s = ends.findIndex(e => at < e);
      if (s !== said) { said = s; status.textContent = names[s]; }
      mark(at);
      if (!await animate(solution[at], still.matches ? 1 : 170, token)) return;
      at++; show();
      if (still.matches) await new Promise(r => setTimeout(r, 120));
      if (token !== run) return;
    }
    playing = false; solveBtn.textContent = 'Replay';
    status.textContent = 'Solved';
  }
  solveBtn.addEventListener('click', () => {
    if (playing) {
      // Finish on a whole move: redraw the last completed position.
      run++; playing = false; cubies.forEach(draw);
      solveBtn.textContent = 'Resume'; status.textContent = 'Paused';
    } else {
      if (at >= solution.length) load();
      play();
    }
  });
  newBtn.addEventListener('click', () => { index = (index + 1) % CUBE_RUNS.length; load(); });

  let rx = -26, ry = -32, drag = null;
  const aim = () => { world.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; };
  stage.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY, rx, ry]; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    ry = drag[3] + (e.clientX - drag[0]) * .5;
    rx = Math.max(-80, Math.min(80, drag[2] - (e.clientY - drag[1]) * .5)); aim();
  });
  ['pointerup', 'pointercancel'].forEach(n => stage.addEventListener(n, () => { drag = null; }));
  aim(); load(); root.hidden = false;
})();
