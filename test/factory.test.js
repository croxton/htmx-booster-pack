import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoosterExt, BoosterFactory } from 'booster-under-test';
import { count, logged, moduleRequests, mountPage, pause, untilLogged } from './helpers.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('loading components', () => {
  it('mounts a component on page load', async () => {
    const { factory } = mountPage('<div id="a" data-booster="probe">a</div>');

    await untilLogged('#a:mount');
    expect(factory.loaded).toEqual([
      expect.objectContaining({ name: 'probe', selector: '#a' }),
    ]);
    expect(factory.loaded[0].instance.mounted).toBe(true);
    expect(factory.loading).toEqual([]);
  });

  it('works with a custom extension name', async () => {
    mountPage('<div id="a" data-widgets="probe">a</div><div id="b" data-booster="probe">b</div>', {
      ext: 'widgets',
    });

    await untilLogged('#a:mount');
    await pause();
    expect(count('#b:mount')).toBe(0);
  });

  it('refuses an invalid extension name', () => {
    expect(() => new BoosterExt(BoosterFactory, '1-bad name')).toThrow('invalid extension name');
  });

  it('imports from basePath, with the version as ?v=', async () => {
    mountPage(`
      <div id="a" data-booster="probe" data-version="7">a</div>
      <div id="b" data-booster="noDefault">b</div>
    `, { config: { basePath: '/test/fixtures/boosts/' } });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await untilLogged('#a:mount');
    await expect.poll(moduleRequests).toEqual(expect.arrayContaining(['probe.js?v=7', 'noDefault.js?v=1']));
  });

  it('warns about invalid JSON in the config meta tag and uses the defaults', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const meta = document.createElement('meta');
    meta.name = 'broken-config';
    meta.content = '{basePath:';
    document.head.append(meta);

    try {
      expect(new BoosterFactory('broken').config.basePath).toBe('scripts/boosts');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('invalid JSON'), expect.anything());
    } finally {
      meta.remove();
    }
  });
});

describe('validation', () => {
  it.each([
    ['no id', '<div data-booster="probe">x</div>', "doesn't have an ID"],
    ['no name', '<div id="x" data-booster="">x</div>', 'missing component name'],
    ['an invalid name', '<div id="x" data-booster="../probe">x</div>', 'invalid component name'],
    ['an invalid strategy', '<div id="x" data-booster="probe" data-load="sometimes">x</div>', 'invalid loading strategy'],
    ['an invalid version', '<div id="x" data-booster="probe" data-version="1.2">x</div>', 'invalid version'],
  ])('skips a component with %s', async (_, html, warning) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { factory } = mountPage(html);

    await pause();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(warning));
    expect(logged()).toEqual([]);
    expect(factory.loading).toEqual([]);
  });

  it('accepts combined strategies', async () => {
    mountPage('<div id="a" data-booster="probe" data-load="idle | media(min-width: 1px)">a</div>');

    await untilLogged('#a:mount');
  });
});

describe('errors', () => {
  it('reports a component that throws in mount(), and still mounts the others', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { factory } = mountPage(`
      <div id="t" data-booster="throws">t</div>
      <div id="a" data-booster="probe">a</div>
    `);

    await untilLogged('#a:mount');
    await expect.poll(() => error.mock.calls.length).toBeGreaterThan(0);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('failed to load component throws'), expect.any(Error));
    expect(window.thrown.mounted).toBe(false);
    expect(factory.loaded.map(entry => entry.name)).toEqual(['probe']);
    expect(factory.loading).toEqual([]);
  });

  it('reports a module without a default export', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { factory } = mountPage('<div id="n" data-booster="noDefault">n</div>');

    await expect.poll(() => error.mock.calls.length).toBeGreaterThan(0);
    expect(error.mock.calls[0][1].message).toContain('does not export a default class');
    expect(factory.loaded).toEqual([]);
    expect(factory.loading).toEqual([]);
  });

  it('reports a module that fails to import', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { factory } = mountPage('<div id="m" data-booster="missing">m</div>');

    await expect.poll(() => error.mock.calls.length).toBeGreaterThan(0);
    expect(error).toHaveBeenCalledWith(expect.stringContaining('failed to load component missing'), expect.anything());
    expect(factory.loading).toEqual([]);
  });
});

describe('duplicates', () => {
  it('mounts a component once, however often it is asked to load', async () => {
    const { factory, main } = mountPage('<div id="a" data-booster="probe">a</div>');
    const el = main.querySelector('#a');

    factory.lazyload(el);
    factory.mount(main);
    await untilLogged('#a:mount');
    factory.lazyload(el);
    factory.mount(main);

    await pause();
    expect(count('#a:mount')).toBe(1);
    expect(factory.loaded).toHaveLength(1);
  });

  it('mounts one component for elements that share an id', async () => {
    const { factory } = mountPage(`
      <div id="a" data-booster="probe">a</div>
      <div id="a" data-booster="probe">a again</div>
    `);

    await untilLogged('#a:mount');
    await pause();
    expect(count('#a:mount')).toBe(1);
    expect(factory.loaded).toHaveLength(1);
  });
});
