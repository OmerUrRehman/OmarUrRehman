// For browsers that draw without a graphics chip. The same carpets as finished pictures: one scroll slides a whole page.
// Each picture shows more than a screen, so it can be placed to match the live camera exactly at any window shape.
export const WIDEN = 1.2,
  SHAPE = 2;
export function pictures(host, zoomOut) {
  host.hidden = false;
  const files = new Map();
  // fetch early, unpack only when it is about to be shown
  const get = (n) => {
    if (!files.has(n)) {
      const im = new Image();
      files.set(
        n,
        new Promise((done) => {
          im.onload = im.onerror = () => done(im);
        }),
      );
      im.alt = '';
      im.src = `/stills/${n}.webp`;
    }
    return files.get(n);
  };
  let now = '',
    page = null,
    box = [1, 1];
  const fit = (im) => {
    im.style.height = box[1] + 'px';
    im.style.width = box[0] + 'px';
  };
  const move = { duration: 760, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'both' };
  return {
    soft: true,
    D: {},
    get,
    resize() {
      const W = innerWidth,
        H = innerHeight,
        h = Math.max((H * WIDEN) / zoomOut(W / H), H, W / SHAPE);
      box = [h * SHAPE, h];
      host.querySelectorAll('img').forEach(fit);
    },
    // show a picture. dir: 1 = slide up to it, -1 = slide down, 0 = swap in place
    async show(n, dir, calm) {
      if (n === now) return;
      now = n;
      const im = (await get(n)).cloneNode();
      await im.decode().catch(() => {});
      if (n !== now) return;
      fit(im);
      if (page && !dir) {
        page.append(im);
        const old = [...page.children].slice(0, -1);
        im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 0 : 220 }).onfinish = () => old.forEach((e) => e.remove());
        return;
      }
      const last = page;
      page = document.createElement('div');
      page.append(im);
      host.append(page);
      if (!last || calm) {
        last?.remove();
        page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 0 : 420 });
        return;
      }
      page.animate([{ transform: `translateY(${dir * 100}%)` }, { transform: 'none' }], move);
      last.animate([{ transform: 'none' }, { transform: `translateY(${dir * -100}%)` }], move).onfinish = () => last.remove();
    },
  };
}
