import { beforeEach, describe, expect, it } from 'vitest';
import { clearLog, logged, mountPage, onCleanup, pause, swap, untilLogged } from './helpers.js';

const PAGE1 = `
  <a id="nav" hx-get="/__fixtures/page2.html" hx-target="#main" hx-push-url="/page2">page 2</a>
  <div id="c1" data-booster="probe">c1</div>
`;

beforeEach(() => {
  // Page 1's URL serves its own content, for history cache misses
  const start = location.href;
  history.replaceState(history.state, '', '/__fixtures/page1.html');
  onCleanup(() => history.replaceState(history.state, '', start));
});

/** Go back, and wait for htmx to restore the page. */
async function back() {
  const restored = new Promise(resolve => document.body.addEventListener('htmx:historyRestore', resolve, { once: true }));
  history.back();
  await restored;
  await pause(60);
}

/** Mount page 1, then follow the link to page 2. */
async function toPage2(html = PAGE1) {
  const page = mountPage(html);
  await untilLogged('#c1:mount');

  document.getElementById('nav').click();
  await untilLogged('#c3:mount');
  expect(location.pathname).toBe('/page2');

  return page;
}

describe('back button', () => {
  it('regression #3: unmounts the page\'s components and remounts the old ones, after a partial swap', async () => {
    const { factory } = await toPage2();

    // A partial swap makes the next history save forget #main's components
    await swap('/__fixtures/poll2.html', '#poll2', 'outerHTML');
    clearLog();

    await back();
    await untilLogged('#c1:mount');

    expect(location.pathname).toBe('/__fixtures/page1.html');
    expect(logged()).toEqual(['#c3:beforeUnmount', '#c3:unmount', '#c1:mount']);
    expect(factory.loaded.map(entry => entry.selector)).toEqual(['#c1']);
  });

  it('unmounts and remounts on a history cache miss', async () => {
    await toPage2();
    clearLog();

    sessionStorage.removeItem('htmx-history-cache');
    await back();
    await untilLogged('#c1:mount');

    expect(logged()).toEqual(['#c3:beforeUnmount', '#c3:unmount', '#c1:mount']);
  });
});

describe('restoring markup from before components changed it', () => {
  // The probe counts its mounts in data-mounts on its element

  it('restores a component\'s original markup', async () => {
    await toPage2();

    await back();
    await untilLogged('#c1:mount');

    expect(document.getElementById('c1').dataset.mounts).toBe('1');
  });

  it('keeps the changed markup with data-reset="false"', async () => {
    await toPage2(PAGE1.replace('data-booster="probe"', 'data-booster="probe" data-reset="false"'));
    clearLog();

    await back();
    await untilLogged('#c1:mount');

    expect(document.getElementById('c1').dataset.mounts).toBe('2');
  });

  it('restores the original markup of hx-history-preserve elements', async () => {
    const preserved = '<div id="p1" hx-history-preserve>original</div><div id="p2" hx-history-preserve data-reset="false">original</div>';
    await toPage2(PAGE1 + preserved);

    await back();
    await untilLogged('#c1:mount');
    expect(document.getElementById('p1').textContent).toBe('original');

    // Change them on page 1, go forward and back again
    document.getElementById('p1').textContent = 'changed';
    document.getElementById('p2').textContent = 'changed';
    clearLog();
    document.getElementById('nav').click();
    await untilLogged('#c3:mount');

    await back();
    await untilLogged('#c1:mount');

    expect(document.getElementById('p1').textContent).toBe('original');
    expect(document.getElementById('p2').textContent).toBe('changed');
  });
});
