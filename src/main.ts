import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/noto-nastaliq-urdu/arabic-400.css';
import './style.css';
import type { Stage } from './scene/stage';
import type { ShapeName } from './scene/shapes';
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

/* ---------- 3D scene ---------- */
let stage: Stage | undefined;
let latestScore: number | null = null;
const hero = $('.hero');
const picks = $$<HTMLButtonElement>('[data-pick]');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function pick(button: HTMLButtonElement) {
  for (const other of picks) other.setAttribute('aria-pressed', String(other === button));
  stage?.show(hero, button.dataset.pick as ShapeName);
}

// The text is ready first; the scene loads after it. Without WebGL the page still works.
import('./scene/stage').then(async ({ Stage }) => {
  await document.fonts.load("800 20px 'Archivo Variable'", 'OMAR').catch(() => undefined);
  stage = new Stage($<HTMLCanvasElement>('.scene'));
  stage.placeMessage(latestScore);
  pick(picks.find((button) => button.getAttribute('aria-pressed') === 'true')!);
  stage.prepare();
  if (calm) return;
  // Go through the three once or twice, then rest. Choosing one stops it.
  let turns = 0;
  const cycle = setInterval(() => {
    if (document.hidden || scrollY > innerHeight * 0.5) return;
    pick(picks[++turns % picks.length]);
    if (turns >= 6) clearInterval(cycle);
  }, 4600);
  for (const button of picks) button.addEventListener('click', () => clearInterval(cycle));
}).catch((error) => {
  console.info('3D scene is off:', error.message);
  document.documentElement.classList.add('flat'); // still pictures instead
});
for (const button of picks) button.addEventListener('click', () => pick(button));

/* ---------- project list: pointing at a project builds its shape ---------- */
const list = $('[data-list]');
const rows = $$<HTMLAnchorElement>('[data-view]', list);
for (const row of rows) {
  const view = () => {
    for (const other of rows) other.classList.toggle('is-shown', other === row);
    stage?.show(list, row.dataset.view as ShapeName);
  };
  row.addEventListener('pointerenter', view);
  row.addEventListener('focus', view);
}

/* ---------- navigation: hides on the way down, returns on the way up ---------- */
const nav = $('[data-nav]');
const name = $('h1');
let lastY = scrollY;
const onScroll = () => {
  const y = scrollY, place = name.getBoundingClientRect();
  nav.classList.toggle('is-solid', place.top < 70 || (y > 40 && innerWidth < 960));
  nav.classList.toggle('has-name', place.bottom < 60);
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
  const [{ Converter }, dictionary, english] = await Promise.all([
    import('./lib/urdu'),
    import('./data/dictionary.tsv?raw'),
    import('./data/english_words.tsv?raw'),
  ]);
  const converter = new Converter([dictionary.default], english.default, 'short');
  const input = $<HTMLTextAreaElement>('#urdu');
  const output = $('[data-roman]');
  const chips = $$('.chips button', converterBox);
  const render = () => {
    const { pieces } = converter.convert(input.value);
    const known = pieces.some((piece) => piece.source !== 'other');
    output.textContent = known ? pieces.map((piece) => piece.text).join('') : input.value.trim() ? 'Type in Urdu script, or pick a sentence.' : '';
    for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.urdu === input.value));
  };
  input.addEventListener('input', render);
  for (const chip of chips) chip.addEventListener('click', () => { input.value = chip.dataset.urdu!; render(); });
  render();
});

/* ---------- spam filter ---------- */
const spamBox = $('[data-spam]');
whenNear(spamBox, async () => {
  const [{ classify, cleanText }, data] = await Promise.all([import('./lib/spam'), import('./data/spam-model.json')]);
  const model = data.default as unknown as SpamModel;
  const input = $<HTMLTextAreaElement>('#message');
  const verdict = $('[data-verdict]');
  const reasons = $('[data-reasons]');
  const why = $('[data-why]');
  const meter = $('[data-meter]');
  // The cleaning step turns numbers into "num" and links into "httplink". Show what was typed instead.
  const readable = (term: string) => {
    if (/^(num)+$/.test(term)) return 'a number';
    if (term.includes('httplink')) return 'a link';
    if (!term.includes('num')) return term;
    return input.value.split(/\s+/).find((word) => cleanText(word) === term)?.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') ?? term;
  };

  const render = () => {
    const result = classify(input.value, model);
    const empty = !input.value.trim();
    const sure = !empty && result.known > 0;
    verdict.textContent = empty ? 'Waiting' : !sure ? 'Not sure' : result.isSpam ? 'Spam' : 'Normal';
    verdict.dataset.is = !sure ? '' : result.isSpam ? 'spam' : 'normal';
    latestScore = sure ? result.score : null;
    stage?.placeMessage(latestScore);
    const pull = Math.sign(result.words[0]?.effect ?? 0);
    why.textContent = !sure ? '' : result.isSpam
      ? pull > 0 ? 'The spam words outweigh the rest.' : 'Some words look normal, but not enough to save it.'
      : pull > 0 ? 'Some words look like spam, but not enough to cross the line.' : 'The normal words outweigh the rest.';
    meter.hidden = !sure;
    meter.style.setProperty('--at', `${50 + Math.max(-1, Math.min(1, result.score / 1.6)) * 50}%`);
    const top = result.words.filter((w) => Math.abs(w.effect) > 0.01).slice(0, 4);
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
      name.textContent = readable(w.term);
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

