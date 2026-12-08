import { expect } from 'vitest';
import { BoosterConductor, BoosterExt, BoosterFactory } from 'booster-under-test';

const cleanups = [];

/**
 * Run something after the current test.
 *
 * @param {() => void | Promise<void>} fn
 */
export function onCleanup(fn) {
  cleanups.push(fn);
}

export async function runCleanups() {
  while (cleanups.length) {
    await cleanups.pop()();
  }
}

export const pause = (ms = 100) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Set up a page with a Booster extension, the way a site would.
 *
 * Writes the `<ext>-config` meta tag (components load from test/fixtures/boosts),
 * a `<main id="main" hx-history-elt>` holding `html`, and `hx-ext` on the body,
 * then defines the extension and processes the page with htmx.
 *
 * @param {string} html Markup for #main.
 * @param {object} [options]
 * @param {typeof BoosterFactory} [options.factory] The factory class for the extension.
 * @param {Array|null} [options.conductors] Conductors to register; null for no conductor factory.
 * @param {typeof BoosterConductor} [options.conductorFactory] The conductor factory class.
 * @param {object} [options.config] Extra settings for the meta tag.
 * @param {string} [options.ext] The extension name.
 * @returns {{ factory: BoosterFactory, conductor: BoosterConductor|null, main: HTMLElement }}
 */
export function mountPage(html, {
  factory = BoosterFactory,
  conductors = null,
  conductorFactory = BoosterConductor,
  config = {},
  ext = 'booster',
} = {}) {
  const meta = document.createElement('meta');
  meta.name = `${ext}-config`;
  meta.content = JSON.stringify({ basePath: 'test/fixtures/boosts', ...config });
  document.head.append(meta);

  const main = document.createElement('main');
  main.id = 'main';
  main.setAttribute('hx-history-elt', '');
  main.innerHTML = html;
  document.body.append(main);
  document.body.setAttribute('hx-ext', ext);

  // Subclass the factory so tests can see the instance the extension makes
  const page = { factory: null, conductor: null, main };
  const Tracked = class extends factory {
    constructor(...args) {
      super(...args);
      page.factory = this;
    }
  };
  new BoosterExt(Tracked, ext);

  if (conductors) {
    page.conductor = new conductorFactory(ext, conductors);
  }

  htmx.process(document.body);

  onCleanup(() => {
    // Cancel loads still waiting on a strategy, so they can't mount into a later test
    for (const instance of [page.factory, page.conductor]) {
      if (!instance) {
        continue;
      }
      instance._loadTokens?.clear();
      instance._pending?.clear();
      instance.pendingLoads?.clear();
      instance.loadTokens?.clear();
      const selectors = [
        ...instance.loading,
        ...(instance.registered ?? []).map(entry => entry.selector),
      ];
      for (const selector of selectors) {
        window.dispatchEvent(new CustomEvent('booster:detached', { detail: { selector } }));
      }
      instance.loading = [];
      if (instance.registered) {
        instance.registered = [];
      }
    }
    main.remove();
    meta.remove();
    document.body.removeAttribute('hx-ext');
  });

  return page;
}

/**
 * Swap a fixture response into a target, and wait for htmx to settle.
 *
 * @param {string} path e.g. '/__fixtures/frag.html' or '/__status/204'
 * @param {string|Element} target
 * @param {string} [swapStyle]
 */
export async function swap(path, target, swapStyle = 'innerHTML') {
  await htmx.ajax('GET', path, { target, swap: swapStyle });
  await pause(60); // htmx settles after 20ms by default
}

/** The lifecycle calls logged by the probe components and conductors. */
export const logged = () => [...window.log];

/** How many times an entry was logged. */
export const count = entry => window.log.filter(item => item === entry).length;

/** Clear the log. */
export const clearLog = () => {
  window.log.length = 0;
};

/** Wait until the log contains an entry. */
export async function untilLogged(entry, timeout = 2000) {
  await expect.poll(() => window.log, { timeout }).toContain(entry);
}

/**
 * Count live window listeners for the given event types.
 *
 * @param {string[]} types
 * @returns {{ counts: () => Record<string, number> }}
 */
export function trackWindowListeners(types) {
  const live = Object.fromEntries(types.map(type => [type, new Set()]));
  const add = window.addEventListener;
  const remove = window.removeEventListener;

  window.addEventListener = function (type, listener, options) {
    if (live[type]) {
      live[type].add(listener);
      if (options?.once) {
        add.call(window, type, () => live[type].delete(listener), { once: true });
      }
    }
    return add.call(window, type, listener, options);
  };

  window.removeEventListener = function (type, listener, options) {
    live[type]?.delete(listener);
    return remove.call(window, type, listener, options);
  };

  onCleanup(() => {
    window.addEventListener = add;
    window.removeEventListener = remove;
  });

  return {
    counts: () => Object.fromEntries(types.map(type => [type, live[type].size])),
  };
}

/** URLs of loaded component and conductor modules, e.g. 'probe.js?v=1'. */
export const moduleRequests = () => performance.getEntriesByType('resource')
  .map(entry => new URL(entry.name))
  .filter(url => url.pathname.startsWith('/test/fixtures/boosts/'))
  .map(url => url.pathname.split('/').pop() + url.search);
