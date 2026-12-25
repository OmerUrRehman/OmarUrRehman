import '@fontsource-variable/familjen-grotesk';
import '@fontsource-variable/instrument-sans';
import '@fontsource/noto-nastaliq-urdu/arabic-400.css';
import './style.css';
import { startHero } from './hero';
import type { Converter, Spelling } from './lib/urdu';
import type { SpamModel } from './lib/spam';

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;
const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)];

/** Run something once, shortly before an element scrolls into view. */
function whenNear(element: Element, run: () => void, margin = '600px') {
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      run();
    }
  }, { rootMargin: margin });
  observer.observe(element);
}

startHero($<HTMLCanvasElement>('.hero-canvas'), $('.hero-caption'));

/* ---------- navigation: hides on the way down, returns on the way up ---------- */
const nav = $('[data-nav]');
let lastY = scrollY;
const onScroll = () => {
  const y = scrollY;
  nav.classList.toggle('is-solid', y > innerHeight * 0.7);
  if (Math.abs(y - lastY) > 6) {
    nav.classList.toggle('is-hidden', y > lastY && y > innerHeight * 0.7);
    lastY = y;
  }
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/* ---------- bars grow once ---------- */
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const chart of $$('[data-bars]')) {
    chart.classList.add('will-grow');
    whenNear(chart, () => chart.classList.add('grown'), '-15% 0px');
  }
}

/* ---------- Urdu converter ---------- */
const converterBox = $('[data-converter]');
whenNear(converterBox, async () => {
  const [{ Converter }, dictionary, exact, english] = await Promise.all([
    import('./lib/urdu'),
    import('./data/dictionary.tsv?raw'),
    import('./data/dictionary_exact.tsv?raw'),
    import('./data/english_words.tsv?raw'),
  ]);
  const converters: Record<Spelling, Converter> = {
    short: new Converter([dictionary.default], english.default, 'short'),
    exact: new Converter([dictionary.default, exact.default], english.default, 'exact'),
  };
  const input = $<HTMLTextAreaElement>('#urdu');
  const output = $('[data-roman]');
  let spelling: Spelling = 'short';

  const render = () => {
    const { pieces } = converters[spelling].convert(input.value);
    if (!pieces.some((piece) => piece.source !== 'other')) {
      output.textContent = input.value.trim() ? 'Type in Urdu script, or pick a sentence.' : '';
      return;
    }
    output.replaceChildren(...pieces.map((piece) => {
      if (piece.source === 'other') return document.createTextNode(piece.text);
      const word = document.createElement('span');
      word.textContent = piece.text;
      word.dataset.source = piece.source;
      return word;
    }));
  };
  input.addEventListener('input', render);
  for (const chip of $$('.chips button', converterBox)) {
    chip.addEventListener('click', () => { input.value = chip.textContent!; render(); });
  }
  const toggles = $$('[data-spelling]', converterBox);
  for (const button of toggles) {
    button.addEventListener('click', () => {
      spelling = button.dataset.spelling as Spelling;
      for (const other of toggles) other.setAttribute('aria-pressed', String(other === button));
      render();
    });
  }
  render();
});

/* ---------- spam filter ---------- */
const spamBox = $('[data-spam]');
whenNear(spamBox, async () => {
  const [{ classify }, data] = await Promise.all([import('./lib/spam'), import('./data/spam-model.json')]);
  const model = data.default as unknown as SpamModel;
  const input = $<HTMLTextAreaElement>('#message');
  const word = $('.verdict-word', spamBox);
  const dot = $('.scale i', spamBox);
  const reasons = $('[data-reasons]');
  // The cleaning step replaces every number and link with one of these two words.
  const readable: Record<string, string> = { num: 'a number', httplink: 'a link' };

  const render = () => {
    const result = classify(input.value, model);
    const empty = !input.value.trim();
    word.textContent = empty ? 'Waiting' : result.known === 0 ? 'Not sure' : result.isSpam ? 'Spam' : 'Normal';
    dot.style.setProperty('--at', `${empty || !result.known ? 50 : 50 + 47 * Math.tanh(result.score / 1.6)}%`);
    dot.style.setProperty('--dot', result.isSpam && result.known ? 'var(--signal)' : '#1f8f6d');
    const top = result.words.filter((w) => Math.abs(w.effect) > 0.01).slice(0, 5);
    const largest = Math.max(...top.map((w) => Math.abs(w.effect)), 0.001);
    if (!top.length) {
      const none = document.createElement('li');
      none.className = 'none';
      none.textContent = empty ? 'Type a message to see which words matter.' : 'It has not learned any of these words.';
      reasons.replaceChildren(none);
      return;
    }
    reasons.replaceChildren(...top.map((w) => {
      const row = document.createElement('li');
      row.className = w.effect > 0 ? 'spammy' : '';
      const name = document.createElement('b');
      name.textContent = readable[w.term] ?? w.term;
      const bar = document.createElement('i');
      bar.style.setProperty('--w', String((Math.abs(w.effect) / largest) * 100));
      const side = document.createElement('span');
      side.textContent = w.effect > 0 ? 'more spam' : 'less spam';
      row.append(name, bar, side);
      return row;
    }));
  };
  input.addEventListener('input', render);
  for (const chip of $$('.chips button', spamBox)) {
    chip.addEventListener('click', () => { input.value = chip.textContent!; render(); });
  }
  render();
});

/* ---------- Drift pictures ---------- */
const stage = $('[data-gallery]');
const places = $$('[data-shot]');
const source = (name: string) => `/drift/${name}.webp`;
whenNear(stage, () => { for (const place of places) new Image().src = source(place.dataset.shot!); });
let request = 0;
for (const place of places) {
  place.addEventListener('click', async () => {
    const mine = ++request;
    for (const other of places) other.setAttribute('aria-pressed', String(other === place));
    const next = new Image(1600, 762);
    next.src = source(place.dataset.shot!);
    next.alt = place.dataset.alt!;
    await next.decode().catch(() => undefined);
    if (mine !== request) return;
    const previous = $$('img', stage);
    next.className = 'is-entering';
    stage.append(next);
    next.getBoundingClientRect(); // start the fade from fully transparent
    next.className = '';
    setTimeout(() => previous.forEach((image) => image.remove()), 650);
  });
}
