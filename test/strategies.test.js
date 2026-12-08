import { describe, expect, it } from 'vitest';
import { page } from '@vitest/browser/context';
import { loadStrategies } from 'booster-under-test';
import { onCleanup, pause, trackWindowListeners } from './helpers.js';

function fixture(html) {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  document.body.append(holder);
  onCleanup(() => holder.remove());
}

/** Follow a promise, so a test can check whether it has settled yet. */
function track(promise) {
  const state = { settled: false, value: undefined };
  promise.then((value) => {
    state.settled = true;
    state.value = value;
  });
  return state;
}

const detach = selector => window.dispatchEvent(
  new CustomEvent('booster:detached', { detail: { selector } }),
);

describe('parsing', () => {
  it.each(['eager', 'immediate', '', null, undefined])('%s loads straight away', (strategy) => {
    expect(loadStrategies(strategy, '#x')).toEqual([]);
  });

  it('makes one promise for each part of a combined strategy', () => {
    fixture('<div id="x"></div>');

    expect(loadStrategies('idle | visible | event(go) | media(min-width: 1px)', '#x')).toHaveLength(4);
    expect(loadStrategies('eager | idle', '#x')).toHaveLength(1);
  });

  it('waits for every part of a combined strategy', async () => {
    const all = track(Promise.all(loadStrategies('idle | event(strategy:combined)', '#x')));

    await pause(50);
    expect(all.settled).toBe(false);

    window.dispatchEvent(new Event('strategy:combined'));
    await expect.poll(() => all.settled).toBe(true);
  });
});

describe('idle', () => {
  it('resolves', async () => {
    await expect(Promise.all(loadStrategies('idle', '#x'))).resolves.toBeDefined();
  });
});

describe('visible', () => {
  const offscreen = '<div style="height: 300vh"></div><div id="below">below the fold</div>';

  it('waits until the element scrolls into view', async () => {
    fixture(offscreen);
    const [visible] = loadStrategies('visible', '#below');
    const state = track(visible);

    await pause(100);
    expect(state.settled).toBe(false);

    document.getElementById('below').scrollIntoView();
    await expect.poll(() => state.settled).toBe(true);
    expect(state.value).not.toBe(false);
  });

  it('passes a root margin to the IntersectionObserver', () => {
    // Browsers ignore rootMargin inside an iframe, which is where Vitest
    // runs tests, so check the option rather than its effect.
    fixture(offscreen);
    const Original = window.IntersectionObserver;
    const options = [];
    window.IntersectionObserver = class extends Original {
      constructor(callback, init) {
        super(callback, init);
        options.push(init);
      }
    };
    onCleanup(() => {
      window.IntersectionObserver = Original;
      detach('#below');
    });

    loadStrategies('visible(0px 0px 200px 0px)', '#below');
    loadStrategies('visible', '#below');

    expect(options.map(init => init.rootMargin)).toEqual(['0px 0px 200px 0px', '0px 0px 0px 0px']);
  });

  it('resolves straight away when no element matches', async () => {
    const [visible] = loadStrategies('visible', '#missing');

    await expect(visible).resolves.not.toBe(false);
  });

  it('resolves false when its element is detached, and stops listening', async () => {
    fixture(offscreen);
    const listeners = trackWindowListeners(['booster:detached']);
    const [visible] = loadStrategies('visible', '#below');

    detach('#other');
    detach('#below');

    await expect(visible).resolves.toBe(false);
    expect(listeners.counts()).toEqual({ 'booster:detached': 0 });
  });
});

describe('media', () => {
  it('resolves straight away when the query matches', async () => {
    const [media] = loadStrategies('media(min-width: 1px)', '#x');

    await expect(media).resolves.not.toBe(false);
  });

  it('waits until the query matches', async () => {
    await page.viewport(600, 600);
    onCleanup(() => page.viewport(414, 896));
    const [media] = loadStrategies('media(max-width: 400px)', '#x');
    const state = track(media);

    await pause(50);
    expect(state.settled).toBe(false);

    await page.viewport(390, 600);
    await expect.poll(() => state.settled).toBe(true);
    expect(state.value).not.toBe(false);
  });

  it('resolves false when its element is detached, and stops listening', async () => {
    const listeners = trackWindowListeners(['booster:detached']);
    const [media] = loadStrategies('media(min-width: 100000px)', '#x');

    detach('#x');

    await expect(media).resolves.toBe(false);
    expect(listeners.counts()).toEqual({ 'booster:detached': 0 });
  });
});

describe('event', () => {
  it('resolves when the event is dispatched on window', async () => {
    const [event] = loadStrategies('event(strategy:go)', '#x');
    const state = track(event);

    await pause(20);
    expect(state.settled).toBe(false);

    window.dispatchEvent(new CustomEvent('strategy:go'));
    await expect.poll(() => state.settled).toBe(true);
    expect(state.value).not.toBe(false);
  });

  it('resolves straight away without an event name', async () => {
    const [event] = loadStrategies('event()', '#x');

    await expect(event).resolves.not.toBe(false);
  });

  it('regression #5: leaves no listeners once the event has fired', async () => {
    const listeners = trackWindowListeners(['strategy:fired', 'booster:detached']);
    const [event] = loadStrategies('event(strategy:fired)', '#x');
    expect(listeners.counts()).toEqual({ 'strategy:fired': 1, 'booster:detached': 1 });

    window.dispatchEvent(new CustomEvent('strategy:fired'));
    await event;

    expect(listeners.counts()).toEqual({ 'strategy:fired': 0, 'booster:detached': 0 });
  });

  it('regression #5: leaves no listeners once its element is detached', async () => {
    const listeners = trackWindowListeners(['strategy:never', 'booster:detached']);
    const [event] = loadStrategies('event(strategy:never)', '#x');

    detach('#x');

    await expect(event).resolves.toBe(false);
    expect(listeners.counts()).toEqual({ 'strategy:never': 0, 'booster:detached': 0 });
  });
});
