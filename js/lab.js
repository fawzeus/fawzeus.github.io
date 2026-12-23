// Project tabs in the Work section. The demos load only when they are needed.
const $ = (selector, root = document) => root.querySelector(selector);
const lab = $('[data-lab]');
const tabs = [...lab.querySelectorAll('.lab__tab')];
const stage = $('[data-lab-stage]');
let stop = null;
let request = 0;

async function open(tab, focus = false) {
  tabs.forEach((item) => {
    item.setAttribute('aria-selected', String(item === tab));
    item.tabIndex = item === tab ? 0 : -1;
  });
  $('#lab-panel').setAttribute('aria-labelledby', tab.id);
  $('[data-lab-name]').textContent = tab.textContent;
  $('[data-lab-text]').textContent = tab.dataset.text;
  $('[data-lab-meta]').textContent = tab.dataset.meta;
  $('[data-lab-source]').href = tab.dataset.source;
  const strip = tab.parentElement;
  strip.scrollTo({ left: tab.offsetLeft - strip.offsetLeft - 24 });
  if (focus) tab.focus({ preventScroll: true });
  const mine = ++request;
  try {
    const { demos } = await import('./demos.js');
    if (mine !== request) return;
    stop?.();
    stage.replaceChildren();
    stop = demos[tab.dataset.demo](stage) ?? null;
  } catch {
    stage.textContent = 'This demo didn’t load. Check your connection and reload the page.';
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => open(tab, true));
  tab.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    open(tabs[(index + step + tabs.length) % tabs.length], true);
  });
});

document.querySelectorAll('[data-try]').forEach((button) => {
  button.addEventListener('click', () => {
    open($(`#tab-${button.dataset.try}`), true);
    lab.scrollIntoView();
  });
});

new IntersectionObserver(([entry], observer) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  if (request === 0) open(tabs[0]);
}, { rootMargin: '500px' }).observe(lab);

// The canvases repaint when the site switches between dark and light.
new MutationObserver(() => dispatchEvent(new Event('themechange')))
  .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
