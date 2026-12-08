import { describe, expect, it, vi } from 'vitest';
import { clearLog, count, logged, mountPage, onCleanup, pause, swap, untilLogged } from './helpers.js';

const PAGE = `
  <div id="poll">poll</div>
  <div class="idless">id-less target</div>
  <div id="multi">multi</div>
  <div id="c1" data-booster="probe">c1</div>
`;

/** Mount PAGE and wait for #c1 to mount. */
async function ready(html = PAGE) {
  const page = mountPage(html);
  await untilLogged('#c1:mount');
  clearLog();
  return page;
}

describe('swapping #main', () => {
  it('unmounts the old components and mounts the new ones, in order', async () => {
    const { factory } = await ready();

    await swap('/__fixtures/main-c3.html', '#main');
    await untilLogged('#c3:mount');

    expect(logged()).toEqual(['#c1:beforeUnmount', '#c1:unmount', '#c3:mount']);
    expect(factory.loaded.map(entry => entry.selector)).toEqual(['#c3']);
  });

  it('calls beforeUnmount() while the old content is still in the page', async () => {
    await ready();

    await swap('/__fixtures/main-c3.html', '#main');

    expect(window.connectedAtBeforeUnmount).toEqual({ '#c1': true });
  });
});

describe('partial swaps leave other components alone', () => {
  it('regression: a swap of another element does not call beforeUnmount() on #main\'s components', async () => {
    // The original bug: beforeUnmount() used the previous swap's target
    // (#main by default), so a poll faded out every video on the page.
    await ready();

    await swap('/__fixtures/poll.html', '#poll', 'outerHTML');
    await swap('/__fixtures/poll.html', '#poll', 'outerHTML');

    await pause();
    expect(logged()).toEqual([]);
  });

  it('regression #2: an id-less target', async () => {
    await ready();

    await swap('/__fixtures/frag.html', document.querySelector('.idless'));

    await pause();
    expect(logged()).toEqual([]);
  });

  it('regression #2: an outerHTML swap with several root elements', async () => {
    await ready();

    await swap('/__fixtures/multi-root.html', '#multi', 'outerHTML');

    await pause();
    expect(logged()).toEqual([]);
  });

  it('regression #2: a beforeend swap only mounts the new component', async () => {
    await ready();

    await swap('/__fixtures/append-c7.html', '#main', 'beforeend');
    await untilLogged('#c7:mount');

    await pause();
    expect(logged()).toEqual(['#c7:mount']);
  });

  it.each(['afterbegin', 'beforebegin', 'afterend', 'none'])('regression #2: a %s swap leaves #c1 alone', async (style) => {
    await ready();

    await swap('/__fixtures/frag.html', '#c1', style);

    await pause();
    expect(logged()).toEqual([]);
  });
});

describe('swapping a component\'s own element', () => {
  it('regression #9: an outerHTML swap remounts the component', async () => {
    const { factory } = await ready();

    await swap('/__fixtures/c1-new.html', '#c1', 'outerHTML');
    await untilLogged('#c1:mount');

    expect(logged()).toEqual(['#c1:beforeUnmount', '#c1:unmount', '#c1:mount']);
    expect(factory.loaded).toHaveLength(1);
    expect(document.querySelector('#c1').textContent).toBe('c1 v2');
  });

  it('an innerHTML swap into the component remounts it', async () => {
    await ready();

    await swap('/__fixtures/frag.html', '#c1');
    await untilLogged('#c1:mount');

    expect(logged()).toEqual(['#c1:beforeUnmount', '#c1:unmount', '#c1:mount']);
  });
});

describe('responses that are not swapped', () => {
  it.each([
    ['204 No Content', '/__status/204'],
    ['500 error', '/__status/500'],
  ])('regression #4: a %s response does not call beforeUnmount()', async (_, path) => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); // htmx logs the 500
    onCleanup(() => vi.restoreAllMocks());
    await ready();

    await swap(path, '#main');

    await pause();
    expect(logged()).toEqual([]);
  });

  it('regression #4: a htmx:beforeSwap listener that cancels the swap', async () => {
    await ready();
    htmx.on('htmx:beforeSwap', (event) => {
      event.detail.shouldSwap = false;
    });

    await swap('/__fixtures/main-c3.html', '#main');

    await pause();
    expect(logged()).toEqual([]);
  });

  it('a htmx:beforeSwap listener that changes the target', async () => {
    await ready();
    htmx.on('htmx:beforeSwap', (event) => {
      event.detail.target = document.getElementById('main');
    });

    await swap('/__fixtures/main-c3.html', '#poll');
    await untilLogged('#c3:mount');

    expect(logged()).toEqual(['#c1:beforeUnmount', '#c1:unmount', '#c3:mount']);
  });
});

describe('components still loading', () => {
  const PENDING = `
    <div id="poll">poll</div>
    <div id="c1" data-booster="probe">c1</div>
    <div style="height: 300vh"></div>
    <div id="c2" data-booster="probe" data-load="visible">c2 below the fold</div>
  `;

  it('waits for its loading strategy', async () => {
    const { factory } = await ready(PENDING);

    await pause();
    expect(count('#c2:mount')).toBe(0);
    expect(factory.loading).toEqual(['#c2']);

    document.getElementById('c2').scrollIntoView();
    await untilLogged('#c2:mount');
  });

  it('regression #1: swapped out and rendered again with the same id, it mounts once', async () => {
    const { factory } = await ready(PENDING);

    await swap('/__fixtures/main-c2-top.html', '#main');
    await untilLogged('#c2:mount');

    await pause(200);
    expect(count('#c2:mount')).toBe(1);
    expect(factory.loaded.map(entry => entry.selector).sort()).toEqual(['#c2', '#c3']);
    expect(factory.loading).toEqual([]);
  });

  it('a pending component outside the swap target stays pending, then mounts once', async () => {
    const { factory } = await ready(PENDING);

    await swap('/__fixtures/poll.html', '#poll', 'outerHTML');
    expect(factory.loading).toEqual(['#c2']);

    document.getElementById('c2').scrollIntoView();
    await untilLogged('#c2:mount');
    await pause();
    expect(count('#c2:mount')).toBe(1);
  });
});
