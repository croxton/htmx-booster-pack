import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLog, count, logged, moduleRequests, mountPage, pause, swap, untilLogged } from './helpers.js';

const A = { conductor: 'conductorA', selector: '[data-ca]' };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('registering', () => {
  it('loads a conductor passed to the constructor when its selector is on the page', async () => {
    const { conductor } = mountPage('<div data-ca>a</div>', { conductors: [A] });

    await untilLogged('conductorA:mount');
    expect(conductor.loaded.conductorA.mounted).toBe(true);
  });

  it('loads a conductor from the config meta tag', async () => {
    mountPage('', { conductors: [], config: { conductors: [{ conductor: 'conductorB' }] } });

    await untilLogged('conductorB:mount');
  });

  it('loads a conductor without a selector once', async () => {
    const { conductor } = mountPage('<div id="poll">poll</div>', { conductors: [{ conductor: 'conductorB' }] });
    await untilLogged('conductorB:mount');

    await swap('/__fixtures/poll.html', '#poll', 'outerHTML');
    conductor.register({ conductor: 'conductorB' });

    await pause();
    expect(count('conductorB:mount')).toBe(1);
    expect(conductor.registered).toHaveLength(1);
  });

  it('warns about an invalid registration', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { conductor } = mountPage('', { conductors: [] });

    conductor.register({ selector: '[data-x]' });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('invalid conductor registration'), expect.anything());
    expect(conductor.registered).toEqual([]);
  });

  it('regression #8: imports with ?v=1 by default, or the given version', async () => {
    mountPage('<div data-ca>a</div><div data-cc>c</div>', {
      conductors: [A, { conductor: 'conductorC', selector: '[data-cc]', version: 3 }],
    });

    await untilLogged('conductorA:mount');
    await untilLogged('conductorC:mount');
    expect(moduleRequests()).toEqual(expect.arrayContaining(['conductorA.js?v=1', 'conductorC.js?v=3']));
  });
});

describe('lifecycle', () => {
  it('mounts when its selector appears, and unmounts when it goes', async () => {
    mountPage('<div id="poll">poll</div>', { conductors: [A] });
    await pause();
    expect(logged()).toEqual([]);

    await swap('/__fixtures/with-ca.html', '#main');
    await untilLogged('conductorA:mount');
    clearLog();

    await swap('/__fixtures/empty.html', '#main');
    expect(logged()).toEqual(['conductorA:beforeUnmount', 'conductorA:unmount']);
    clearLog();

    await swap('/__fixtures/with-ca.html', '#main');
    expect(logged()).toEqual(['conductorA:mount']);
  });

  it('refreshes after a swap while its selector is on the page', async () => {
    mountPage('<div id="poll">poll</div><div data-ca>a</div>', { conductors: [A] });
    await untilLogged('conductorA:mount');
    clearLog();

    await swap('/__fixtures/poll.html', '#poll', 'outerHTML');

    expect(logged()).toContain('conductorA:refresh');
    expect(logged()).not.toContain('conductorA:unmount');
  });

  it('regression #4: a 204 response does not call beforeUnmount()', async () => {
    mountPage('<div id="poll">poll</div><div data-ca>a</div>', { conductors: [A] });
    await untilLogged('conductorA:mount');
    clearLog();

    await swap('/__status/204', '#main');

    await pause();
    expect(logged()).toEqual([]);
  });

  it('regression #6: a pending conductor whose element was swapped out loads when it comes back', async () => {
    const { conductor } = mountPage(`
      <div id="poll">poll</div>
      <div style="height: 300vh"></div>
      <div data-cv>below the fold</div>
    `, { conductors: [{ conductor: 'conductorV', selector: '[data-cv]', strategy: 'visible' }] });
    await pause();
    expect(conductor.loading).toEqual(['conductorV']);

    await swap('/__fixtures/empty.html', '#main');
    await swap('/__fixtures/with-cv-top.html', '#main');

    await untilLogged('conductorV:mount');
    await pause();
    expect(count('conductorV:mount')).toBe(1);
    expect(conductor.loading).toEqual([]);
  });
});
