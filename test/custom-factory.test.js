// The README's custom factory examples, and an older style of custom factory,
// must keep components' lifecycles right.
import { describe, expect, it } from 'vitest';
import { BoosterFactory, loadStrategies } from 'booster-under-test';
import ReadmeComponentFactory from 'virtual:readme/component-factory';
import ReadmeConductorFactory from 'virtual:readme/conductor-factory';
import { clearLog, count, logged, mountPage, pause, swap, untilLogged } from './helpers.js';

/**
 * A factory written before Booster tracked elements, like older versions of
 * the starter kit's: it imports and mounts components itself, and only keeps
 * selectors in `loading`.
 */
class OldStyleFactory extends BoosterFactory {
  lazyload(el) {
    const component = el.dataset[this.extension];
    const selector = `#${CSS.escape(el.id)}`;
    if (this.loaded.some(item => item.selector === selector) || this.loading.includes(selector)) {
      return;
    }
    this.loading.push(selector);
    Promise.all(loadStrategies(el.dataset.load ?? null, selector))
      .then(() => (document.querySelector(selector) ? import(/* @vite-ignore */ `/test/fixtures/boosts/${component}.js`) : null))
      .then((module) => {
        if (!module || !document.querySelector(selector)) {
          return;
        }
        const instance = new module.default(selector);
        instance.mounted = true;
        instance.mount();
        this.loaded.push({ name: component, selector, instance });
      })
      .finally(() => {
        this.loading = this.loading.filter(item => item !== selector);
      });
  }
}

const PAGE = `
  <a id="nav" hx-get="/__fixtures/page2.html" hx-target="#main" hx-push-url="/page2">page 2</a>
  <div class="idless">id-less target</div>
  <div id="multi">multi</div>
  <div id="c1" data-booster="probe">c1</div>
`;

describe.each([
  ['README component factory', ReadmeComponentFactory],
  ['old-style factory', OldStyleFactory],
])('%s', (_, factory) => {
  async function ready(html = PAGE) {
    const page = mountPage(html, { factory });
    await untilLogged('#c1:mount');
    clearLog();
    return page;
  }

  it('swapping #main unmounts the old components and mounts the new ones', async () => {
    await ready();

    await swap('/__fixtures/main-c3.html', '#main');
    await untilLogged('#c3:mount');

    expect(logged()).toEqual(['#c1:beforeUnmount', '#c1:unmount', '#c3:mount']);
  });

  it('regression #2: id-less and multi-root swaps leave other components alone', async () => {
    await ready();

    await swap('/__fixtures/frag.html', document.querySelector('.idless'));
    await swap('/__fixtures/multi-root.html', '#multi', 'outerHTML');

    await pause();
    expect(logged()).toEqual([]);
  });

  it('regression #9: an outerHTML swap of a component\'s element remounts it', async () => {
    await ready();

    await swap('/__fixtures/c1-new.html', '#c1', 'outerHTML');
    await untilLogged('#c1:mount');

    expect(logged()).toEqual(['#c1:beforeUnmount', '#c1:unmount', '#c1:mount']);
  });

  it('regression #3: the back button unmounts and remounts after a partial swap', async () => {
    await ready();
    document.getElementById('nav').click();
    await untilLogged('#c3:mount');
    await swap('/__fixtures/poll2.html', '#poll2', 'outerHTML');
    clearLog();

    const restored = new Promise(resolve => document.body.addEventListener('htmx:historyRestore', resolve, { once: true }));
    history.back();
    await restored;
    await untilLogged('#c1:mount');

    expect(logged()).toEqual(['#c3:beforeUnmount', '#c3:unmount', '#c1:mount']);
  });
});

describe('README component factory', () => {
  it('regression #1: a pending component rendered again with the same id mounts once', async () => {
    mountPage(`
      <div style="height: 300vh"></div>
      <div id="c2" data-booster="probe" data-load="visible">c2 below the fold</div>
    `, { factory: ReadmeComponentFactory });
    await pause();

    await swap('/__fixtures/main-c2-top.html', '#main');
    await untilLogged('#c2:mount');

    await pause(200);
    expect(count('#c2:mount')).toBe(1);
  });
});

describe('README conductor factory', () => {
  it('loads, refreshes and unmounts a conductor', async () => {
    mountPage('<div id="poll">poll</div>', {
      conductors: [{ conductor: 'conductorA', selector: '[data-ca]' }],
      conductorFactory: ReadmeConductorFactory,
    });

    await swap('/__fixtures/with-ca.html', '#main');
    await untilLogged('conductorA:mount');

    await swap('/__fixtures/poll.html', '#poll', 'outerHTML');
    expect(logged()).toContain('conductorA:refresh');

    clearLog();
    await swap('/__fixtures/empty.html', '#main');
    expect(logged()).toEqual(['conductorA:beforeUnmount', 'conductorA:unmount']);
  });

  it('regression #6: a pending conductor whose element was swapped out loads when it comes back', async () => {
    mountPage(`
      <div id="poll">poll</div>
      <div style="height: 300vh"></div>
      <div data-cv>below the fold</div>
    `, {
      conductors: [{ conductor: 'conductorV', selector: '[data-cv]', strategy: 'visible' }],
      conductorFactory: ReadmeConductorFactory,
    });
    await pause();

    await swap('/__fixtures/empty.html', '#main');
    await swap('/__fixtures/with-cv-top.html', '#main');

    await untilLogged('conductorV:mount');
    await pause();
    expect(count('conductorV:mount')).toBe(1);
  });
});
