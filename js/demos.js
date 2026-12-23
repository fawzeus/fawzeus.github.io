// Browser versions of the ideas behind the original projects. Each demo takes a
// container, builds itself inside it and returns a function that stops it.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
const button = (text, onclick, main = false) => el('button', { type: 'button', className: `btn btn--sm ${main ? 'btn--primary' : 'btn--ghost'}`, textContent: text, onclick });
const output = (text = '') => {
  const node = el('p', { className: 'demo__out', textContent: text });
  node.setAttribute('role', 'status');
  return node;
};
const bar = (...items) => el('div', { className: 'demo__bar' }, ...items);
const count = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;

// Canvas that keeps its backing store in step with its CSS size and the theme.
function surface(host, ratio, draw, label) {
  const canvas = el('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  canvas.style.aspectRatio = String(ratio);
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  const view = { canvas, ctx, width: 0, height: 0 };
  const fit = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    view.width = box.width;
    view.height = box.width / ratio;
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };
  const observer = new ResizeObserver(fit);
  view.start = () => { fit(); observer.observe(canvas); addEventListener('themechange', draw); };
  view.stop = () => { observer.disconnect(); removeEventListener('themechange', draw); };
  return view;
}

/* ---------- Pathfinding ---------- */
export function search(kind, walls, cols, rows, start, goal) {
  const from = new Map([[start, -1]]);
  const cost = new Map([[start, 0]]);
  const closed = new Set();
  const order = [];
  const guess = (cell) => (kind === 'A*'
    ? Math.abs((cell % cols) - (goal % cols)) + Math.abs(Math.floor(cell / cols) - Math.floor(goal / cols)) : 0);
  const open = [start];
  while (open.length) {
    let at = 0;
    if (kind === 'DFS') at = open.length - 1;
    else if (kind !== 'BFS') {
      for (let i = 1; i < open.length; i++) {
        const gap = cost.get(open[i]) + guess(open[i]) - cost.get(open[at]) - guess(open[at]);
        if (gap < 0 || (gap === 0 && guess(open[i]) < guess(open[at]))) at = i;
      }
    }
    const [cell] = open.splice(at, 1);
    if (closed.has(cell)) continue;
    closed.add(cell);
    order.push(cell);
    if (cell === goal) break;
    const x = cell % cols;
    const y = Math.floor(cell / cols);
    for (const [dx, dy] of [[0, -1], [-1, 0], [0, 1], [1, 0]]) {
      const nx = x + dx;
      const ny = y + dy;
      const next = ny * cols + nx;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || walls.has(next) || closed.has(next)) continue;
      const step = cost.get(cell) + 1;
      if (kind !== 'DFS' && cost.has(next) && cost.get(next) <= step) continue;
      cost.set(next, step);
      from.set(next, cell);
      open.push(next);
    }
  }
  const path = [];
  if (closed.has(goal)) for (let cell = goal; cell !== -1; cell = from.get(cell)) path.unshift(cell);
  return { order, path };
}

// Depth-first maze on the odd cells, then a few extra openings so routes differ.
export function maze(cols, rows, random = Math.random) {
  const walls = new Set(Array.from({ length: cols * rows }, (_, i) => i));
  const stack = [cols + 1];
  walls.delete(cols + 1);
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const x = cell % cols;
    const y = Math.floor(cell / cols);
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => (
      x + dx > 0 && y + dy > 0 && x + dx < cols - 1 && y + dy < rows - 1 && walls.has((y + dy) * cols + x + dx)));
    if (!next.length) { stack.pop(); continue; }
    const [dx, dy] = next[Math.floor(random() * next.length)];
    walls.delete((y + dy / 2) * cols + x + dx / 2);
    walls.delete((y + dy) * cols + x + dx);
    stack.push((y + dy) * cols + x + dx);
  }
  for (let i = 0; i < cols * rows * 0.05; i++) {
    walls.delete((1 + Math.floor(random() * (rows - 2))) * cols + 1 + Math.floor(random() * (cols - 2)));
  }
  return walls;
}

function pathDemo(host) {
  const narrow = host.clientWidth < 560;
  const cols = narrow ? 21 : 41;
  const rows = narrow ? 25 : 21;
  let start = cols + 1;
  let goal = (rows - 2) * cols + cols - 2;
  let walls = maze(cols, rows);
  let result = { order: [], path: [] };
  let seen = 0;
  let trail = 0;
  let frame = 0;
  const pick = el('select', {}, ...['A*', 'Dijkstra', 'BFS', 'DFS'].map((name) => el('option', { textContent: name })));
  pick.setAttribute('aria-label', 'Algorithm');
  const out = output();
  const box = el('div', { className: 'demo' });

  function draw() {
    const { ctx, width, height } = view;
    const size = width / cols;
    const paint = (cells, colour, inset = 0) => {
      ctx.fillStyle = colour;
      for (const cell of cells) ctx.fillRect((cell % cols) * size + inset, Math.floor(cell / cols) * size + inset, size - inset * 2 + 0.4, size - inset * 2 + 0.4);
    };
    ctx.fillStyle = css('--lab-cell');
    ctx.fillRect(0, 0, width, height);
    paint(result.order.slice(0, seen), css('--lab-seen'));
    paint(walls, css('--lab-wallblock'));
    paint(result.path.slice(0, trail), css('--lab-clear'), size * 0.18);
    paint([start], css('--lab-ok'));
    paint([goal], css('--lab-stop'));
  }
  const view = surface(box, cols / rows, draw, 'Grid with walls. The green square is the start and the red square is the goal.');
  const clear = () => { cancelAnimationFrame(frame); result = { order: [], path: [] }; seen = trail = 0; };
  function run() {
    clear();
    result = search(pick.value, walls, cols, rows, start, goal);
    out.textContent = 'Searching...';
    const began = performance.now();
    const step = () => {
      const time = calm.matches ? Infinity : performance.now() - began;
      seen = Math.min(result.order.length, Math.ceil((time / 1300) * result.order.length));
      trail = Math.max(0, Math.min(result.path.length, Math.ceil(((time - 1300) / 500) * result.path.length)));
      draw();
      if (seen < result.order.length || trail < result.path.length) { frame = requestAnimationFrame(step); return; }
      out.textContent = result.path.length
        ? `${pick.value} found a path of ${count(result.path.length - 1, 'step')} after checking ${count(result.order.length, 'square')}.`
        : 'No way through. Erase a wall and try again.';
    };
    step();
  }
  let mode = null;
  const cellAt = (event) => {
    const rect = view.canvas.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * cols);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * rows);
    return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x;
  };
  const drag = (event) => {
    const cell = cellAt(event);
    if (!mode || cell < 0) return;
    if (mode === 'start' && cell !== goal) { start = cell; walls.delete(cell); }
    else if (mode === 'goal' && cell !== start) { goal = cell; walls.delete(cell); }
    else if (cell !== start && cell !== goal) {
      if (mode === 'draw') walls.add(cell);
      if (mode === 'erase') walls.delete(cell);
    }
    draw();
  };
  view.canvas.addEventListener('pointerdown', (event) => {
    const cell = cellAt(event);
    clear();
    mode = cell === start ? 'start' : cell === goal ? 'goal' : walls.has(cell) ? 'erase' : 'draw';
    view.canvas.setPointerCapture(event.pointerId);
    out.textContent = 'Drag to draw or erase walls. Move the green and red squares too.';
    drag(event);
  });
  view.canvas.addEventListener('pointermove', drag);
  for (const type of ['pointerup', 'pointercancel']) view.canvas.addEventListener(type, () => { mode = null; });
  pick.onchange = run;
  box.prepend(bar(pick, button('Find path', run, true),
    button('New maze', () => { walls = maze(cols, rows); walls.delete(start); walls.delete(goal); run(); }),
    button('Clear walls', () => { clear(); walls = new Set(); draw(); out.textContent = 'Drag on the grid to draw walls.'; })));
  box.append(out);
  host.append(box);
  view.start();
  run();
  return () => { cancelAnimationFrame(frame); view.stop(); };
}

/* ---------- Huffman ---------- */
export function huffman(text) {
  const counts = new Map();
  for (const char of text) counts.set(char, (counts.get(char) ?? 0) + 1);
  let nodes = [...counts].map(([char, n]) => ({ char, n }));
  if (nodes.length === 1) return [{ char: nodes[0].char, n: nodes[0].n, code: '0' }];
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.n - b.n);
    const [a, b, ...rest] = nodes;
    nodes = [...rest, { n: a.n + b.n, a, b }];
  }
  const table = [];
  const walk = (node, code) => {
    if (!node) return;
    if (node.char !== undefined) table.push({ char: node.char, n: node.n, code });
    else { walk(node.a, `${code}0`); walk(node.b, `${code}1`); }
  };
  walk(nodes[0], '');
  return table.sort((a, b) => b.n - a.n || a.code.length - b.code.length);
}

function huffmanDemo(host) {
  const input = el('textarea', { rows: 4, value: 'the terminal reads the card, the bank says yes, the printer prints the receipt', maxLength: 5000 });
  input.setAttribute('aria-label', 'Text to compress');
  const before = el('i');
  const after = el('i');
  const out = output();
  const codes = el('ul', { className: 'codes' });
  const names = { ' ': 'space', '\n': 'line', '\t': 'tab' };
  const update = () => {
    const table = huffman(input.value);
    const raw = new TextEncoder().encode(input.value).length * 8;
    const packed = table.reduce((sum, row) => sum + row.n * row.code.length, 0);
    before.style.width = raw ? '100%' : '0';
    after.style.width = raw ? `${(packed / raw) * 100}%` : '0';
    out.textContent = raw
      ? `${count(raw, 'bit')} become ${packed.toLocaleString('en')}, ${Math.round((1 - packed / raw) * 100)}% smaller (not counting the code table).`
      : 'Type something to compress it.';
    codes.replaceChildren(...table.slice(0, 24).map((row) => el('li', {},
      el('b', { textContent: names[row.char] ?? row.char }), el('span', { textContent: `×${row.n}` }), el('code', { textContent: row.code }))));
  };
  input.oninput = update;
  host.append(el('div', { className: 'demo' }, input,
    el('div', { className: 'bars' }, el('div', {}, 'Original', before), el('div', {}, 'Compressed', after)), out, codes));
  update();
}

/* ---------- Sudoku ---------- */
const PUZZLES = [
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079',
  '000260701680070090190004500820100040004602900050003028009300074040050036703018000',
  '020810740700003100090002805009040087400208003160030200302700060005600008076051090',
];
const peersClash = (grid, at, digit) => {
  const row = Math.floor(at / 9);
  const col = at % 9;
  const corner = Math.floor(row / 3) * 27 + Math.floor(col / 3) * 3;
  for (let i = 0; i < 9; i++) {
    for (const cell of [row * 9 + i, i * 9 + col, corner + Math.floor(i / 3) * 9 + (i % 3)]) {
      if (cell !== at && grid[cell] === digit) return true;
    }
  }
  return false;
};
export const badCells = (grid) => grid.flatMap((digit, at) => (digit && peersClash(grid, at, digit) ? [at] : []));

export function solveSudoku(given, limit = 3e6) {
  const grid = [...given];
  const empty = grid.flatMap((digit, at) => (digit ? [] : [at]));
  const steps = [];
  let tries = 0;
  let index = 0;
  while (index >= 0 && index < empty.length) {
    const at = empty[index];
    let digit = grid[at] + 1;
    grid[at] = 0;
    while (digit <= 9 && peersClash(grid, at, digit)) digit++;
    if (++tries > limit) return { solved: false, gaveUp: true, tries, steps, grid };
    if (digit <= 9) { grid[at] = digit; index++; } else index--;
    if (steps.length < 200000) steps.push([at, digit <= 9 ? digit : 0]);
  }
  return { solved: index >= 0, tries, steps, grid };
}

function sudokuDemo(host) {
  let puzzle = 0;
  let frame = 0;
  const out = output();
  const board = el('div', { className: 'sudoku' });
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', 'Sudoku grid');
  const cells = Array.from({ length: 81 }, (_, at) => {
    const input = el('input', { type: 'text', inputMode: 'numeric', maxLength: 1, autocomplete: 'off' });
    input.setAttribute('aria-label', `Row ${Math.floor(at / 9) + 1}, column ${(at % 9) + 1}`);
    input.onfocus = () => input.select();
    input.oninput = () => {
      cancelAnimationFrame(frame);
      input.value = input.value.replace(/[^1-9]/g, '');
      input.className = '';
      check();
    };
    input.onkeydown = (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[event.key];
      if (step && cells[at + step]) { event.preventDefault(); cells[at + step].focus(); }
    };
    return input;
  });
  board.append(...cells);
  const read = () => cells.map((cell) => Number(cell.value) || 0);
  function check() {
    const bad = new Set(badCells(read()));
    cells.forEach((cell, at) => cell.classList.toggle('is-bad', bad.has(at)));
    out.textContent = bad.size ? 'The red digits clash. Change one of them.' : 'Type your own puzzle, or press Solve.';
    return bad.size === 0;
  }
  const fill = (digits) => {
    cancelAnimationFrame(frame);
    cells.forEach((cell, at) => { cell.value = Number(digits[at]) || ''; cell.className = ''; });
    check();
  };
  function solve() {
    cancelAnimationFrame(frame);
    cells.forEach((cell) => { if (cell.classList.contains('is-found')) { cell.value = ''; cell.className = ''; } });
    if (!check()) return;
    const result = solveSudoku(read());
    if (!result.solved) {
      out.textContent = result.gaveUp ? 'That one takes too long for this simple solver. Add a few more digits.' : 'This puzzle has no solution.';
      return;
    }
    let at = 0;
    const began = performance.now();
    out.textContent = 'Solving...';
    const step = () => {
      const until = calm.matches ? result.steps.length
        : Math.min(result.steps.length, Math.ceil(((performance.now() - began) / 2200) * result.steps.length));
      for (; at < until; at++) {
        const [cell, digit] = result.steps[at];
        cells[cell].value = digit || '';
        cells[cell].className = 'is-found';
      }
      if (at < result.steps.length) { frame = requestAnimationFrame(step); return; }
      cells.forEach((cell, i) => { cell.value = result.grid[i]; });
      out.textContent = `Solved after ${count(result.tries, 'move')}, including every time it backed up.`;
    };
    step();
  }
  host.append(el('div', { className: 'demo' },
    bar(button('Solve', solve, true),
      button('Another puzzle', () => { puzzle = (puzzle + 1) % PUZZLES.length; fill(PUZZLES[puzzle]); }),
      button('Empty grid', () => fill(''))), board, out));
  fill(PUZZLES[0]);
  return () => cancelAnimationFrame(frame);
}

/* ---------- Buffon ---------- */
function buffonDemo(host) {
  const LINES = 7;
  const RATIO = 0.8; // needle length / line spacing
  let needles = [];
  let total = 0;
  let hits = 0;
  let queue = 0;
  let frame = 0;
  const out = output('Drop some needles to start.');
  const box = el('div', { className: 'demo' });
  function draw() {
    const { ctx, width, height } = view;
    const gap = height / LINES;
    ctx.fillStyle = css('--lab-cell');
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = css('--lab-line');
    for (let i = 0; i < LINES; i++) ctx.fillRect(0, (i + 0.5) * gap - 1, width, 2);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const crossing of [false, true]) {
      ctx.strokeStyle = crossing ? css('--lab-stop') : css('--lab-mark');
      ctx.beginPath();
      for (const needle of needles) {
        if (needle.crossing !== crossing) continue;
        const dx = Math.cos(needle.angle) * RATIO * gap / 2;
        const dy = Math.sin(needle.angle) * RATIO * gap / 2;
        ctx.moveTo(needle.x * width - dx, needle.y * gap - dy);
        ctx.lineTo(needle.x * width + dx, needle.y * gap + dy);
      }
      ctx.stroke();
    }
  }
  const view = surface(box, host.clientWidth < 560 ? 1 : 2, draw, 'Needles on a lined floor. Red needles cross a line.');
  const drop = () => {
    const y = Math.random() * LINES;
    const angle = Math.random() * Math.PI;
    const toLine = Math.abs(y - Math.floor(y) - 0.5);
    const crossing = toLine <= (Math.sin(angle) * RATIO) / 2;
    total++;
    if (crossing) hits++;
    needles.push({ x: Math.random(), y, angle, crossing });
    if (needles.length > 1200) needles.shift();
  };
  const step = () => {
    const batch = calm.matches ? queue : Math.max(1, Math.ceil(queue / 8));
    for (let i = 0; i < batch; i++) drop();
    queue -= batch;
    draw();
    out.textContent = hits
      ? `${count(total, 'needle')}, ${hits.toLocaleString('en')} crossing. Pi is about ${((2 * RATIO * total) / hits).toFixed(4)}.`
      : `${count(total, 'needle')}, none crossing yet.`;
    if (queue > 0) frame = requestAnimationFrame(step);
  };
  const add = (n) => () => { cancelAnimationFrame(frame); queue += n; step(); };
  box.prepend(bar(button('Drop 100', add(100), true), button('Drop 10,000', add(10000)), button('Sweep the floor', () => {
    cancelAnimationFrame(frame);
    needles = [];
    total = hits = queue = 0;
    draw();
    out.textContent = 'Drop some needles to start.';
  })));
  box.append(out);
  host.append(box);
  view.start();
  add(100)();
  return () => { cancelAnimationFrame(frame); view.stop(); };
}

/* ---------- ASCII ---------- */
function asciiDemo(host) {
  const RAMP = ' .:-=+*#%@';
  let image = null;
  let link = null;
  const size = el('input', { type: 'range', min: 40, max: 160, value: 130 });
  size.setAttribute('aria-label', 'Characters per line');
  const colour = el('input', { type: 'checkbox', checked: true });
  const file = el('input', { type: 'file', accept: 'image/*', hidden: true });
  const out = output('');
  const box = el('div', { className: 'demo' });
  const small = el('canvas');
  function draw() {
    const { ctx, width, height } = view;
    ctx.fillStyle = '#07090c';
    ctx.fillRect(0, 0, width, height);
    if (!image) return;
    const columns = Number(size.value);
    const cw = width / columns;
    const ch = cw * 1.7;
    const lines = Math.floor(height / ch);
    small.width = columns;
    small.height = lines;
    const probe = small.getContext('2d', { willReadFrequently: true });
    // Cover the frame, keeping the upper part where faces usually are.
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const sw = width / scale;
    const sh = height / scale;
    probe.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) * 0.55, sw, sh, 0, 0, columns, lines);
    const { data } = probe.getImageData(0, 0, columns, lines);
    ctx.font = `700 ${ch * 0.95}px ui-monospace, Menlo, Consolas, "Liberation Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#edf3fa';
    for (let y = 0; y < lines; y++) {
      for (let x = 0; x < columns; x++) {
        const i = (y * columns + x) * 4;
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
        const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const char = RAMP[Math.min(RAMP.length - 1, Math.floor(light ** 0.75 * RAMP.length))];
        if (char === ' ') continue;
        if (colour.checked) ctx.fillStyle = `rgb(${Math.min(255, r * 1.35 + 25)} ${Math.min(255, g * 1.35 + 25)} ${Math.min(255, b * 1.35 + 25)})`;
        ctx.fillText(char, x * cw, y * ch);
      }
    }
    out.textContent = `${columns} × ${lines} characters. Photos you choose stay on your device.`;
  }
  const load = (src) => {
    const next = new Image();
    next.onload = () => { image = next; draw(); };
    next.onerror = () => { out.textContent = 'That file isn’t an image this browser can open. Try a JPG or PNG.'; };
    next.src = src;
  };
  file.onchange = () => {
    if (!file.files[0]) return;
    if (link) URL.revokeObjectURL(link);
    link = URL.createObjectURL(file.files[0]);
    load(link);
  };
  size.oninput = draw;
  colour.onchange = draw;
  const view = surface(box, host.clientWidth < 560 ? 0.85 : 1.5, draw, 'A photo drawn with text characters');
  box.prepend(bar(button('Choose a photo', () => file.click(), true), el('label', { className: 'demo__bar' }, 'Detail', size), el('label', { className: 'demo__bar' }, colour, 'Colour'), file));
  box.append(out);
  host.append(box);
  view.start();
  load('img/portfolio-portrait-720.webp');
  return () => { view.stop(); if (link) URL.revokeObjectURL(link); };
}

/* ---------- Snake ---------- */
function snakeDemo(host) {
  const narrow = host.clientWidth < 560;
  const cols = narrow ? 17 : 27;
  const rows = narrow ? 17 : 15;
  let snake;
  let heading;
  let turns;
  let fruit;
  let playing = false;
  let timer = 0;
  let best = 0;
  const out = output('Press Play, then use the arrow keys or swipe.');
  const box = el('div', { className: 'demo' });
  const same = (a, b) => a.x === b.x && a.y === b.y;
  const place = () => {
    const free = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!snake.some((part) => same(part, { x, y }))) free.push({ x, y });
    return free[Math.floor(Math.random() * free.length)];
  };
  function reset() {
    const y = Math.floor(rows / 2);
    snake = [5, 4, 3].map((x) => ({ x, y }));
    heading = { x: 1, y: 0 };
    turns = [];
    fruit = place();
  }
  function draw() {
    const { ctx, width, height } = view;
    const s = width / cols;
    ctx.fillStyle = css('--lab-cell');
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = css('--lab-tint');
    for (let y = 0; y < rows; y++) for (let x = y % 2; x < cols; x += 2) ctx.fillRect(x * s, y * s, s, s);
    if (fruit) {
      ctx.fillStyle = css('--lab-stop');
      ctx.beginPath();
      ctx.arc((fruit.x + 0.5) * s, (fruit.y + 0.5) * s, s * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = css('--lab-ok');
    ctx.lineWidth = s * 0.72;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    snake.forEach((part, i) => ctx[i ? 'lineTo' : 'moveTo']((part.x + 0.5) * s, (part.y + 0.5) * s));
    ctx.stroke();
    ctx.fillStyle = '#10233f';
    ctx.beginPath();
    ctx.arc((snake[0].x + 0.5 + heading.x * 0.12) * s, (snake[0].y + 0.5 + heading.y * 0.12) * s, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  function over(text) {
    playing = false;
    clearTimeout(timer);
    play.textContent = 'Play again';
    out.textContent = text;
  }
  function step() {
    heading = turns.shift() ?? heading;
    const head = { x: snake[0].x + heading.x, y: snake[0].y + heading.y };
    const eats = same(head, fruit);
    const body = eats ? snake : snake.slice(0, -1);
    const score = snake.length - 3;
    if (head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows || body.some((part) => same(part, head))) {
      best = Math.max(best, score);
      over(`Game over with ${count(score, 'point')}. Your best is ${best}.`);
      return;
    }
    snake = [head, ...body];
    if (eats) {
      fruit = place();
      if (!fruit) { draw(); over('You filled the whole board!'); return; }
    }
    out.textContent = count(snake.length - 3, 'point');
    draw();
    timer = setTimeout(step, Math.max(70, 150 - snake.length * 2));
  }
  function turn(x, y) {
    const last = turns.at(-1) ?? heading;
    if (!playing || turns.length > 2 || (last.x === x && last.y === y) || (last.x === -x && last.y === -y)) return;
    turns.push({ x, y });
  }
  const view = surface(box, cols / rows, draw, 'Snake game board');
  const play = button('Play', () => {
    clearTimeout(timer);
    reset();
    playing = true;
    play.textContent = 'Restart';
    play.blur();
    view.canvas.scrollIntoView({ block: 'nearest' });
    step();
  }, true);
  const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  const onKey = (event) => {
    if (!playing || !KEYS[event.key]) return;
    event.preventDefault();
    turn(...KEYS[event.key]);
  };
  addEventListener('keydown', onKey);
  let from = null;
  view.canvas.addEventListener('pointerdown', (event) => { from = event; view.canvas.setPointerCapture(event.pointerId); });
  view.canvas.addEventListener('pointermove', (event) => {
    if (!from) return;
    const dx = event.clientX - from.clientX;
    const dy = event.clientY - from.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) turn(Math.sign(dx), 0); else turn(0, Math.sign(dy));
    from = event;
  });
  for (const type of ['pointerup', 'pointercancel']) view.canvas.addEventListener(type, () => { from = null; });
  const arrow = (label, rotate, x, y) => {
    const node = button('', () => turn(x, y));
    node.setAttribute('aria-label', label);
    node.innerHTML = `<svg class="icon" viewBox="0 0 24 24" style="transform:rotate(${rotate}deg)" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>`;
    return node;
  };
  const pad = el('div', { className: 'pad' }, arrow('Up', 0, 0, -1), arrow('Left', -90, -1, 0), arrow('Down', 180, 0, 1), arrow('Right', 90, 1, 0));
  box.prepend(bar(play));
  box.append(out, pad);
  host.append(box);
  reset();
  view.start();
  return () => { clearTimeout(timer); removeEventListener('keydown', onKey); view.stop(); };
}

export const demos = { path: pathDemo, huffman: huffmanDemo, sudoku: sudokuDemo, buffon: buffonDemo, ascii: asciiDemo, snake: snakeDemo };
