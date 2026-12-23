// Payment terminal: opens from "See it work", reads a card, prints the résumé.
const $ = (selector, root = document) => root.querySelector(selector);
const pos = $('[data-terminal]');
const toggle = $('[data-terminal-toggle]');
const receipt = $('#receipt');
const lcd = $('[data-lcd]');
const menu = $('[data-lcd-menu]');
const card = $('[data-card]');
const steps = [...pos.querySelectorAll('.pos__steps li')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, calm.matches ? 0 : ms); });

const READY = lcd.textContent;
const MESSAGES = ['Card detected', 'Reading card...', 'Reading card...', 'Checking card...', 'Contacting bank...'];
const SECTIONS = { 1: ['about', 'About'], 2: ['experience', 'Experience'], 3: ['skills', 'Toolkit'], 4: ['work', 'Work'], 5: ['contact', 'Contact'] };
let run = 0; // a newer action cancels whatever is still waiting

function show(text, withMenu = false) {
  if (lcd.textContent !== text) lcd.textContent = text;
  menu.hidden = !withMenu;
}
const mark = (done) => steps.forEach((step, index) => step.classList.toggle('is-done', index < done));

function reset() {
  run++;
  pos.dataset.state = 'idle';
  receipt.inert = true;
  mark(0);
  show(READY, true);
}

async function print() {
  if (pos.dataset.state !== 'idle') return;
  const mine = ++run;
  pos.dataset.state = 'reading';
  for (let index = 0; index < MESSAGES.length; index++) {
    show(MESSAGES[index]);
    await wait(index === 4 ? 650 : 380);
    if (mine !== run) return;
    mark(index + 1);
  }
  $('[data-receipt-time]').textContent = new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  pos.dataset.state = 'printed';
  receipt.inert = false;
  mark(steps.length);
  show('Approved. Please take your receipt.');
}

async function tear() {
  const mine = ++run;
  const focused = receipt.contains(document.activeElement);
  pos.dataset.state = 'torn';
  await wait(460);
  if (mine !== run) return;
  reset();
  if (focused) card.focus({ preventScroll: true });
}

async function press(key) {
  if (key === 'stop' || key === 'clear') {
    if (pos.dataset.state === 'printed') tear(); else reset();
    return;
  }
  if (pos.dataset.state !== 'idle') return;
  if (key === 'ok') { print(); return; }
  if (!SECTIONS[key]) { show(`No option ${key}. Press 1 to 5.`, true); return; }
  const mine = ++run;
  const [id, name] = SECTIONS[key];
  show(`Opening ${name}...`);
  await wait(260);
  if (mine !== run) return;
  document.getElementById(id).scrollIntoView();
  await wait(900);
  if (mine === run) reset();
}

function setOpen(open) {
  if (open === !pos.hidden) return;
  pos.hidden = !open;
  pos.classList.toggle('is-opening', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'Close' : 'See it work';
  reset();
}

reset();
toggle.addEventListener('click', () => setOpen(pos.hidden));
document.querySelectorAll('[data-terminal-open]').forEach((link) => {
  link.addEventListener('click', () => setOpen(true)); // the link itself then scrolls there
});
if (location.hash === '#terminal') { setOpen(true); pos.scrollIntoView(); }
card.addEventListener('click', print);
$('[data-tear]').addEventListener('click', tear);
$('.keys', pos).addEventListener('click', (event) => {
  const key = event.target.closest('[data-key]');
  if (key) press(key.dataset.key);
});
