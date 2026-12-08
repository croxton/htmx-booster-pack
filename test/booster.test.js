import { afterEach, describe, expect, it, vi } from 'vitest';
import { Booster } from 'booster-under-test';
import { onCleanup } from './helpers.js';

function fixture(html) {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  document.body.append(holder);
  onCleanup(() => holder.remove());
}

afterEach(() => {
  new Booster().destroyState('global');
  vi.restoreAllMocks();
});

describe('options', () => {
  class Widget extends Booster {
    constructor(elm, options) {
      super(elm, options);
      this.options = { a: 1, b: 1 };
    }
  }

  it('merges constructor options, defaults and data-options', () => {
    fixture(`<div id="w" data-options='{"b":2,"c":3}'></div>`);

    expect(new Widget('#w', { z: 0 }).options).toEqual({ z: 0, a: 1, b: 2, c: 3 });
  });

  it('accepts an element as well as a selector', () => {
    fixture(`<div id="w" data-options='{"c":3}'></div>`);

    expect(new Widget(document.getElementById('w')).options).toEqual({ a: 1, b: 1, c: 3 });
  });

  it('warns and uses the defaults when data-options is not valid JSON', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fixture(`<div id="w" data-options='{b: 2'></div>`);

    expect(new Widget('#w').options).toEqual({ a: 1, b: 1 });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('invalid JSON'), expect.anything());
  });

  it('ignores data-options that are not an object', () => {
    fixture(`<div id="w" data-options='[1,2]'></div>`);

    expect(new Widget('#w').options).toEqual({ a: 1, b: 1 });
  });
});

describe('setState()', () => {
  function watched() {
    const component = new Booster();
    component.stateChange = vi.fn();
    return component;
  }

  it('calls stateChange() with the changed keys only', () => {
    const component = watched();
    component.setState('local', { a: 1, b: 2 });
    component.setState('local', { a: 1, b: 3 });

    expect(component.stateChange).toHaveBeenNthCalledWith(1, { a: 1, b: 2 });
    expect(component.stateChange).toHaveBeenNthCalledWith(2, { b: 3 });
    expect(component.getState()).toEqual({ a: 1, b: 3 });
  });

  it('does not call stateChange() when nothing changed, including equal arrays and objects', () => {
    const component = watched();
    component.setState('local', { n: 1, list: [1, 2], obj: { x: 1 } });
    component.stateChange.mockClear();

    component.setState('local', { n: 1, list: [1, 2], obj: { x: 1 } });

    expect(component.stateChange).not.toHaveBeenCalled();
  });

  it('merges plain objects, and reports only the change', () => {
    const component = watched();
    component.setState('local', { obj: { x: 1 } });
    component.setState('local', { obj: { y: 2 } });

    expect(component.stateChange).toHaveBeenLastCalledWith({ obj: { y: 2 } });
    expect(component.getState().obj).toEqual({ x: 1, y: 2 });
  });

  it('copies arrays, so later changes to the caller\'s array are not shared', () => {
    const component = watched();
    const list = [1];
    component.setState('local', { list });
    list.push(2);

    expect(component.getState().list).toEqual([1]);
  });

  it('ignores changes that are not a plain object', () => {
    const component = watched();
    component.setState('local', [1, 2]);
    component.setState('local', null);

    expect(component.stateChange).not.toHaveBeenCalled();
  });

  it('getState() fills in defaults for missing keys', () => {
    const component = new Booster();
    component.setState('local', { a: 1 });

    expect(component.getState('local', { a: 0, b: 0 })).toEqual({ a: 1, b: 0 });
  });
});

describe('state scopes', () => {
  it('keeps local state per instance', () => {
    const first = new Booster();
    first.setState('local', { n: 1 });

    expect(new Booster().getState('local')).toEqual({});
  });

  it('shares component state between instances of a class', () => {
    class Counter extends Booster {}
    new Counter().setState('component', { n: 1 });

    expect(new Counter().getState('component')).toEqual({ n: 1 });
  });

  it('regression #7: keeps component state apart for two classes with the same name', () => {
    // Minifiers can give different classes the same name
    const First = class Same extends Booster {};
    const Second = class Same extends Booster {};
    new First().setState('component', { secret: 'first' });

    expect(new Second().getState('component')).toEqual({});
  });

  it('shares global state between all components, without component state', () => {
    class One extends Booster {}
    class Two extends Booster {}
    new One().setState('global', { theme: 'dark' });
    new One().setState('component', { mine: true });

    expect(new Two().getState('global')).toEqual({ theme: 'dark' });
  });

  it('destroyState() clears only its own scope', () => {
    class One extends Booster {}
    class Two extends Booster {}
    const one = new One();
    one.setState('local', { l: 1 });
    one.setState('component', { c: 1 });
    one.setState('global', { g: 1 });
    new Two().setState('component', { c: 2 });

    one.destroyState('component');
    expect(one.getState('component')).toEqual({});
    expect(new Two().getState('component')).toEqual({ c: 2 });
    expect(one.getState('local')).toEqual({ l: 1 });
    expect(one.getState('global')).toEqual({ g: 1 });

    one.destroyState('local');
    expect(one.getState('local')).toEqual({});
    expect(one.getState('global')).toEqual({ g: 1 });

    one.destroyState('global');
    expect(one.getState('global')).toEqual({});
  });
});

describe('css() and js()', () => {
  const links = href => [...document.querySelectorAll('link[rel="stylesheet"]')]
    .filter(link => link.getAttribute('href') === href);
  const scripts = src => [...document.querySelectorAll('script')]
    .filter(script => script.getAttribute('src') === src);

  it('adds a stylesheet once, however often it is asked for', async () => {
    const href = '/test/fixtures/assets/a.css';
    const component = new Booster();

    const [first, second] = await Promise.all([component.css(href), new Booster().css([href])]);

    expect(links(href)).toHaveLength(1);
    expect(first[0]).toBe(second[0]);
  });

  it('reuses a stylesheet that is already on the page', async () => {
    const href = '/test/fixtures/assets/b.css';
    const existing = document.createElement('link');
    existing.rel = 'stylesheet';
    existing.href = href;
    document.head.append(existing);

    const [link] = await new Booster().css(href);

    expect(link).toBe(existing);
    expect(links(href)).toHaveLength(1);
  });

  it('adds a script once and runs it once', async () => {
    const src = '/test/fixtures/assets/a.js';
    const component = new Booster();

    await Promise.all([component.js(src), component.js([src])]);

    expect(scripts(src)).toHaveLength(1);
    expect(window.assetRuns).toBe(1);
  });

  it('rejects when a stylesheet fails to load, and loads it again next time', async () => {
    const href = '/__status/404?sheet';
    const component = new Booster();

    await expect(component.css(href)).rejects.toThrow('failed to load stylesheet');
    await expect(component.css(href)).rejects.toThrow('failed to load stylesheet');
    expect(links(href)).toHaveLength(0);
  });

  it('rejects when a script fails to load, and loads it again next time', async () => {
    const src = '/__status/404?script';
    const component = new Booster();

    await expect(component.js(src)).rejects.toThrow('failed to load script');
    await expect(component.js(src)).rejects.toThrow('failed to load script');
    expect(scripts(src)).toHaveLength(0);
  });
});
